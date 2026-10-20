import type { Request, RequestHandler, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import type { RedisReply } from 'rate-limit-redis';
import { redis, logRedisIssue } from '@/infrastructure/redis/client';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

export const RATE_LIMITS = {
  loginFailedPerIp: { windowMs: 15 * MINUTE, limit: 30 },
  loginFailedPerEmail: { windowMs: 15 * MINUTE, limit: 5 },
  forgotPasswordPerIp: { windowMs: HOUR, limit: 10 },
  forgotPasswordPerEmail: { windowMs: HOUR, limit: 3 },
  resetPasswordPerIp: { windowMs: HOUR, limit: 30 },
  resetPasswordPerEmail: { windowMs: HOUR, limit: 10 },
  createTenantPerIp: { windowMs: HOUR, limit: 10 },
  changePasswordFailedPerUser: { windowMs: 15 * MINUTE, limit: 5 },
  uploadLogoPerUser: { windowMs: HOUR, limit: 20 },
  createUserPerUser: { windowMs: HOUR, limit: 300 },
  uploadFilePerUser: { windowMs: HOUR, limit: 60 },
  quizSubmitPerUser: { windowMs: HOUR, limit: 300 },
  teacherMessagePerUser: { windowMs: HOUR, limit: 30 },
} as const;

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
  if (!client) return undefined;

  return new SelfHealingRedisStore({
    prefix: `rl:${name}:`,
    sendCommand: (...args: string[]) => client.call(args[0]!, args.slice(1)) as Promise<RedisReply>,
  });
}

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
    skip: (req) => emailFromBody(req) === null,
  });

const byUser = (options: LimiterOptions): RequestHandler =>
  rateLimit({
    ...baseLimiter(options),
    keyGenerator: (req) => req.user?.id ?? '',
    skip: (req) => !req.user?.id,
  });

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

export const changePasswordLimiter: RequestHandler = byUser({
  name: 'change-password-user',
  ...RATE_LIMITS.changePasswordFailedPerUser,
  countFailuresOnly: true,
});

export const uploadLogoLimiter: RequestHandler = byUser({
  name: 'upload-logo-user',
  ...RATE_LIMITS.uploadLogoPerUser,
});

export const createTenantUserLimiter: RequestHandler = byUser({
  name: 'create-tenant-user',
  ...RATE_LIMITS.createUserPerUser,
});

export const uploadFileLimiter: RequestHandler = byUser({
  name: 'upload-file-user',
  ...RATE_LIMITS.uploadFilePerUser,
});

export const quizSubmitLimiter: RequestHandler = byUser({
  name: 'quiz-submit-user',
  ...RATE_LIMITS.quizSubmitPerUser,
});

export const teacherMessageLimiter: RequestHandler = byUser({
  name: 'teacher-message-user',
  ...RATE_LIMITS.teacherMessagePerUser,
});
