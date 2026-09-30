import type { Request, RequestHandler, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import type { RedisReply } from 'rate-limit-redis';
import { redis, logRedisIssue } from '@/infrastructure/redis/client';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

/**
 * Semua angka rate limit ada di sini. Sekolah/kampus biasanya satu IP publik buat banyak user,
 * jadi batas per-IP sengaja longgar; batas ketat ada di per-email.
 */
export const RATE_LIMITS = {
  loginFailedPerIp: { windowMs: 15 * MINUTE, limit: 30 },
  loginFailedPerEmail: { windowMs: 15 * MINUTE, limit: 5 },
  forgotPasswordPerIp: { windowMs: HOUR, limit: 10 },
  forgotPasswordPerEmail: { windowMs: HOUR, limit: 3 },
  resetPasswordPerIp: { windowMs: HOUR, limit: 30 },
  resetPasswordPerEmail: { windowMs: HOUR, limit: 10 },
  createTenantPerIp: { windowMs: HOUR, limit: 10 },
} as const;

/**
 * rate-limit-redis v6 cuma load script Lua sekali waktu limiter dibuat dan cuma reload kalau error NOSCRIPT.
 * Kalau Redis belum nyala waktu itu, promise-nya rejected selamanya dan rate limit mati permanen
 * sampai server restart. Subclass ini coba load ulang tiap kali script-nya belum ada.
 */
class SelfHealingRedisStore extends RedisStore {
  override async retryableIncrement(key: string): Promise<RedisReply> {
    try {
      await this.incrementScriptSha;
    } catch {
      this.incrementScriptSha = this.loadIncrementScript();
    }
    return super.retryableIncrement(key);
  }
}

function createStore(name: string) {
  const client = redis;
  if (!client) return undefined; // fallback ke MemoryStore bawaan (cuma cocok buat dev / 1 instance)

  return new SelfHealingRedisStore({
    prefix: `rl:${name}:`,
    sendCommand: (...args: string[]) => client.call(args[0]!, args.slice(1)) as Promise<RedisReply>,
  });
}

/**
 * Logger default express-rate-limit nge-print stack trace LENGKAP tiap request kalau Redis mati.
 * Error store diringkas jadi 1 baris (throttle), sedangkan salah konfigurasi (kode ERR_ERL_*, mis. trust proxy)
 * tetap ditampilkan utuh karena itu info penting buat kamu.
 */
const limiterLogger = {
  warn: (error: unknown) => console.warn(error),
  error: (error: unknown, message?: string) => {
    const code = error instanceof Error ? (error as Error & { code?: unknown }).code : undefined;
    if (typeof code === 'string' && code.startsWith('ERR_ERL_')) {
      console.error(error);
      return;
    }
    logRedisIssue(message ?? 'rate limiter: error dari store', error);
  },
};

function emailFromBody(req: Request): string | null {
  const email: unknown = req.body?.email;
  if (typeof email !== 'string') return null;
  const normalized = email.trim().toLowerCase().slice(0, 254);
  return normalized.length > 0 ? normalized : null;
}

interface LimiterOptions {
  name: string;
  windowMs: number;
  limit: number;
  /** true: cuma request gagal (status >= 400) yang dihitung. Dipakai buat login. */
  countFailuresOnly?: boolean;
}

function baseLimiter({ name, windowMs, limit, countFailuresOnly = false }: LimiterOptions) {
  const store = createStore(name);

  return {
    windowMs,
    limit,
    standardHeaders: 'draft-7' as const,
    legacyHeaders: false,
    skipSuccessfulRequests: countFailuresOnly,
    // Redis error -> request tetap lolos (fail-open) daripada login/reset ikut mati.
    passOnStoreError: true,
    logger: limiterLogger,
    ...(store ? { store } : {}),
    handler: (_req: Request, res: Response) => {
      const retryAfterSeconds = Number(res.getHeader('Retry-After')) || Math.ceil(windowMs / 1000);
      const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
      res.status(429).json({
        success: false,
        message: `Terlalu banyak percobaan. Coba lagi sekitar ${minutes} menit lagi.`,
      });
    },
  };
}

const byIp = (options: LimiterOptions): RequestHandler => rateLimit(baseLimiter(options));

const byEmail = (options: LimiterOptions): RequestHandler =>
  rateLimit({
    ...baseLimiter(options),
    keyGenerator: (req) => emailFromBody(req) ?? '',
    // Body tanpa email valid dibiarin lewat; validasi Zod di controller yang nolak, dan batas IP tetap berlaku.
    skip: (req) => emailFromBody(req) === null,
  });

/** IP dulu (murah, gak butuh body), baru email. Urutan ini juga yang jaga jumlah key email di Redis tetap kecil. */
export const loginLimiters: RequestHandler[] = [
  byIp({ name: 'login-ip', ...RATE_LIMITS.loginFailedPerIp, countFailuresOnly: true }),
  byEmail({ name: 'login-email', ...RATE_LIMITS.loginFailedPerEmail, countFailuresOnly: true }),
];

export const forgotPasswordLimiters: RequestHandler[] = [
  byIp({ name: 'forgot-ip', ...RATE_LIMITS.forgotPasswordPerIp }),
  byEmail({ name: 'forgot-email', ...RATE_LIMITS.forgotPasswordPerEmail }),
];

export const resetPasswordLimiters: RequestHandler[] = [
  byIp({ name: 'reset-ip', ...RATE_LIMITS.resetPasswordPerIp }),
  byEmail({ name: 'reset-email', ...RATE_LIMITS.resetPasswordPerEmail }),
];

export const createTenantLimiter: RequestHandler = byIp({ name: 'create-tenant-ip', ...RATE_LIMITS.createTenantPerIp });
