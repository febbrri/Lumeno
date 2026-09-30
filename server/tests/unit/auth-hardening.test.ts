import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import express from 'express';
import type { Express } from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createHash, randomUUID } from 'crypto';
import type { Redis } from 'ioredis';
import { RequestPasswordResetUseCase } from '@/application/use-cases/RequestPasswordResetUseCase';
import { ResetPasswordUseCase } from '@/application/use-cases/ResetPasswordUseCase';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import { UpdateTenantStatusUseCase } from '@/application/use-cases/UpdateTenantStatusUseCase';
import { createRequireAuth, signAuthToken } from '@/presentation/middleware/authMiddleware';
import { SessionRevocation, TenantStatusCache } from '@/infrastructure/redis/authCache';
import type { TenantStatus } from '@/domain/tenants';
import {
  seedPlan,
  createFakeStore,
  FakeTenantRepository,
  FakeUserRepository,
  FakePasswordResetRepository,
  FakeEmailService,
  FakeEntitlementRepository,
  type FakeStore,
} from '../helpers/fakeRepositories';

// ---------- helper ----------

async function listen(app: Express): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const { port } = server.address() as AddressInfo;
  return { baseUrl: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(() => r())) };
}

/** Redis palsu minimal: cukup get/set (+ opsi EX/NX) yang dipakai authCache. */
class FakeRedis {
  data = new Map<string, string>();
  down = false;

  async get(key: string) {
    if (this.down) throw new Error('redis down');
    return this.data.get(key) ?? null;
  }

  async set(key: string, value: string, ...args: (string | number)[]) {
    if (this.down) throw new Error('redis down');
    if (args.includes('NX') && this.data.has(key)) return null;
    this.data.set(key, value);
    return 'OK';
  }
}

const asRedis = (fake: FakeRedis) => fake as unknown as Redis;

// ---------- 1. OTP: percobaan paralel ----------

function extractOtpFromEmail(html: string): string {
  const match = html.match(/<h2[^>]*>(\d{6})<\/h2>/);
  if (!match || !match[1]) throw new Error('Kode OTP gak ketemu di email');
  return match[1];
}

describe('Reset password - percobaan OTP paralel & pencabutan sesi', () => {
  let store: FakeStore;
  let userRepo: FakeUserRepository;
  let emailService: FakeEmailService;
  let revokeAll: ReturnType<typeof vi.fn<(userId: string) => Promise<void>>>;
  let resetUseCase: ResetPasswordUseCase;

  beforeEach(async () => {
    store = createFakeStore();
    seedPlan(store, { id: 'plan-test', name: 'Test Plan', price: 100000, billingCycle: 'monthly' });
    userRepo = new FakeUserRepository(store);
    const resetRepo = new FakePasswordResetRepository(store);
    emailService = new FakeEmailService();
    revokeAll = vi.fn(async () => {});

    resetUseCase = new ResetPasswordUseCase(userRepo as any, resetRepo as any, { revokeAll });
    const requestUseCase = new RequestPasswordResetUseCase(userRepo as any, resetRepo as any, emailService as any);

    await new CreateTenantWithAdminUseCase(
      new FakeTenantRepository(store) as any,
      userRepo as any,
      new FakeEntitlementRepository(store) as any
    ).execute({
      name: 'X Academy', slug: 'x-academy',
      adminName: 'Budi', adminEmail: 'admin@x.test', adminPassword: 'passwordLama123',
      planId: 'plan-test',
    });
    await requestUseCase.execute('admin@x.test');
  });

  it('20 tebakan salah barengan -> jatah yang kepakai tetap maksimal 5, bukan 20', async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () => resetUseCase.execute('admin@x.test', '000000', 'passwordBaru456'))
    );

    expect(results.every((r) => r.status === 'rejected')).toBe(true);
    const record = [...store.passwordResetTokens.values()][0]!;
    expect(record.attempts).toBe(5);
  });

  it('OTP benar dikirim 5x barengan -> cuma 1 yang berhasil, sesi dicabut sekali', async () => {
    const otp = extractOtpFromEmail(emailService.sentEmails[0]!.html);

    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () => resetUseCase.execute('admin@x.test', otp, 'passwordBaru456'))
    );

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(revokeAll).toHaveBeenCalledTimes(1);
  });

  it('reset berhasil -> semua sesi user dicabut; OTP salah -> sesi TIDAK dicabut', async () => {
    const otp = extractOtpFromEmail(emailService.sentEmails[0]!.html);
    const user = await userRepo.findByEmail('admin@x.test');

    await expect(resetUseCase.execute('admin@x.test', '000000', 'passwordBaru456')).rejects.toMatchObject({ statusCode: 400 });
    expect(revokeAll).not.toHaveBeenCalled();

    await resetUseCase.execute('admin@x.test', otp, 'passwordBaru456');
    expect(revokeAll).toHaveBeenCalledWith(user!.id);
  });

  it('yang kesimpen tetap hash OTP (sha256), bukan OTP mentah', () => {
    const otp = extractOtpFromEmail(emailService.sentEmails[0]!.html);
    const record = [...store.passwordResetTokens.values()][0]!;
    expect(record.otpHash).toBe(createHash('sha256').update(otp).digest('hex'));
  });
});

// ---------- 2. requireAuth ----------

describe('requireAuth - status tenant & pencabutan sesi', () => {
  const TENANT_ID = randomUUID();
  const USER_ID = randomUUID();
  let resolveTenantStatus: ReturnType<typeof vi.fn<(tenantId: string) => Promise<TenantStatus | null>>>;
  let getRevokedBefore: ReturnType<typeof vi.fn<(userId: string) => Promise<number | null>>>;
  let baseUrl: string;
  let close: () => Promise<void>;

  const tokenFor = (role: 'tenant_admin' | 'super_admin', tenantId: string | null = TENANT_ID) =>
    signAuthToken({ id: USER_ID, name: 'Budi', email: 'budi@x.test', tenantId, tenantSlug: 'x-academy', role });

  const call = (token: string) =>
    fetch(`${baseUrl}/protected`, { headers: { Authorization: `Bearer ${token}` } });

  beforeEach(async () => {
    resolveTenantStatus = vi.fn(async () => 'ACTIVE' as TenantStatus | null);
    getRevokedBefore = vi.fn(async () => null as number | null);

    const app = express();
    app.get('/protected', createRequireAuth({ resolveTenantStatus, getRevokedBefore }), (req, res) => {
      res.json({ ok: true, userId: req.user?.id });
    });
    ({ baseUrl, close } = await listen(app));
  });

  afterEach(async () => {
    await close();
  });

  it('tenant ACTIVE -> lolos', async () => {
    const res = await call(tokenFor('tenant_admin'));
    expect(res.status).toBe(200);
    expect(resolveTenantStatus).toHaveBeenCalledWith(TENANT_ID);
  });

  it('tenant di-SUSPEND setelah token dibuat -> 403', async () => {
    resolveTenantStatus.mockResolvedValue('SUSPENDED');
    const res = await call(tokenFor('tenant_admin'));
    expect(res.status).toBe(403);
    expect((await res.json()).message).toContain('SUSPENDED');
  });

  it('tenant gak ditemukan -> 403', async () => {
    resolveTenantStatus.mockResolvedValue(null);
    expect((await call(tokenFor('tenant_admin'))).status).toBe(403);
  });

  it('super_admin gak kena cek status tenant (walau tenant HQ-nya suspended)', async () => {
    resolveTenantStatus.mockResolvedValue('SUSPENDED');
    const res = await call(tokenFor('super_admin'));
    expect(res.status).toBe(200);
    expect(resolveTenantStatus).not.toHaveBeenCalled();
  });

  it('token dibuat SEBELUM waktu pencabutan -> 401; token yang dibuat setelahnya lolos', async () => {
    const token = tokenFor('tenant_admin');
    const iat = Math.floor(Date.now() / 1000);

    getRevokedBefore.mockResolvedValue(iat + 10);
    const revoked = await call(token);
    expect(revoked.status).toBe(401);
    expect((await revoked.json()).message).toContain('login ulang');

    getRevokedBefore.mockResolvedValue(iat - 10);
    expect((await call(token)).status).toBe(200);
  });

  it('cek tenant/DB error -> 500 (bukan lolos diam-diam)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    resolveTenantStatus.mockRejectedValue(new Error('db mati'));
    expect((await call(tokenFor('tenant_admin'))).status).toBe(500);
  });

  it('tanpa token / token ngawur -> 401', async () => {
    expect((await fetch(`${baseUrl}/protected`)).status).toBe(401);
    expect((await call('bukan-jwt')).status).toBe(401);
  });
});

// ---------- 3. cache Redis ----------

describe('TenantStatusCache', () => {
  let fake: FakeRedis;
  let cache: TenantStatusCache;

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    fake = new FakeRedis();
    cache = new TenantStatusCache(asRedis(fake));
  });

  it('miss -> baca DB lalu isi cache; panggilan berikutnya gak nyentuh DB', async () => {
    const loader = vi.fn(async () => 'ACTIVE' as TenantStatus | null);
    expect(await cache.resolve('t1', loader)).toBe('ACTIVE');
    expect(await cache.resolve('t1', loader)).toBe('ACTIVE');
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('set() langsung menimpa cache (suspend berlaku instan)', async () => {
    const loader = vi.fn(async () => 'ACTIVE' as TenantStatus | null);
    await cache.resolve('t1', loader);
    await cache.set('t1', 'SUSPENDED');
    expect(await cache.resolve('t1', loader)).toBe('SUSPENDED');
  });

  it('hasil baca DB yang basi TIDAK menimpa nilai baru dari set() (SET NX)', async () => {
    const staleLoader = async () => {
      await cache.set('t1', 'SUSPENDED');
      return 'ACTIVE' as TenantStatus;
    };
    expect(await cache.resolve('t1', staleLoader)).toBe('ACTIVE');
    expect(await cache.resolve('t1', async () => 'ACTIVE')).toBe('SUSPENDED');
  });

  it('Redis mati -> tetap jawab dari DB, gak throw', async () => {
    fake.down = true;
    expect(await cache.resolve('t1', async () => 'SUSPENDED')).toBe('SUSPENDED');
    await expect(cache.set('t1', 'ACTIVE')).resolves.toBeUndefined();
  });

  it('tanpa Redis (client null) -> selalu DB', async () => {
    const noRedis = new TenantStatusCache(null);
    const loader = vi.fn(async () => 'ACTIVE' as TenantStatus | null);
    await noRedis.resolve('t1', loader);
    await noRedis.resolve('t1', loader);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('UpdateTenantStatusUseCase menulis status baru ke cache', async () => {
    const store = createFakeStore();
    seedPlan(store, { id: 'plan-test', name: 'Test Plan', price: 100000, billingCycle: 'monthly' });
    const tenantRepo = new FakeTenantRepository(store) as any;
    const { tenant } = await new CreateTenantWithAdminUseCase(
      tenantRepo, new FakeUserRepository(store) as any, new FakeEntitlementRepository(store) as any
    ).execute({
      name: 'X Academy', slug: 'x-academy',
      adminName: 'Budi', adminEmail: 'admin@x.test', adminPassword: 'rahasia123',
      planId: 'plan-test',
    });

    await new UpdateTenantStatusUseCase(tenantRepo, cache).execute(tenant.id, 'SUSPENDED');

    expect(await cache.resolve(tenant.id, async () => 'ACTIVE')).toBe('SUSPENDED');
  });
});

describe('SessionRevocation', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('revokeAll menyimpan waktu pencabutan (detik), bisa dibaca lagi', async () => {
    const revocation = new SessionRevocation(asRedis(new FakeRedis()));
    expect(await revocation.getRevokedBefore('u1')).toBeNull();

    const before = Math.floor(Date.now() / 1000);
    await revocation.revokeAll('u1');
    const value = await revocation.getRevokedBefore('u1');
    expect(value).toBeGreaterThanOrEqual(before);
    expect(value).toBeLessThanOrEqual(before + 2);
  });

  it('Redis mati / gak ada -> gak throw, dianggap gak ada pencabutan', async () => {
    const fake = new FakeRedis();
    fake.down = true;
    const down = new SessionRevocation(asRedis(fake));
    await expect(down.revokeAll('u1')).resolves.toBeUndefined();
    expect(await down.getRevokedBefore('u1')).toBeNull();

    const none = new SessionRevocation(null);
    await none.revokeAll('u1');
    expect(await none.getRevokedBefore('u1')).toBeNull();
  });
});

// ---------- 4. rate limiter ----------

describe('Rate limiter auth', () => {
  let baseUrl: string;
  let close: () => Promise<void>;
  let limits: typeof import('@/presentation/middleware/rateLimitMiddleware').RATE_LIMITS;

  const post = (path: string, body: unknown) =>
    fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  beforeEach(async () => {
    // Modul di-load ulang tiap test supaya counter (MemoryStore) mulai dari nol.
    vi.resetModules();
    const mod = await import('@/presentation/middleware/rateLimitMiddleware');
    limits = mod.RATE_LIMITS;

    const app = express();
    app.use(express.json());
    app.post('/login', ...mod.loginLimiters, (req, res) => {
      if (req.body.password === 'benar') return res.status(200).json({ success: true });
      return res.status(401).json({ success: false, message: 'Email atau password salah' });
    });
    app.post('/forgot', ...mod.forgotPasswordLimiters, (_req, res) => res.status(200).json({ success: true }));
    ({ baseUrl, close } = await listen(app));
  });

  afterEach(async () => {
    await close();
  });

  it('login gagal berulang untuk 1 email -> 429 setelah batas, lengkap dengan Retry-After', async () => {
    for (let i = 0; i < limits.loginFailedPerEmail.limit; i++) {
      expect((await post('/login', { email: 'a@x.test', password: 'salah' })).status).toBe(401);
    }

    const blocked = await post('/login', { email: 'a@x.test', password: 'salah' });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).toBeTruthy();
    expect(await blocked.json()).toMatchObject({ success: false, message: expect.stringContaining('Terlalu banyak percobaan') });
  });

  it('email dinormalisasi (huruf besar/spasi dianggap email yang sama)', async () => {
    const variants = ['a@x.test', 'A@X.TEST', '  a@x.test  ', 'A@x.test', 'a@X.test'];
    for (const email of variants) {
      expect((await post('/login', { email, password: 'salah' })).status).toBe(401);
    }
    expect((await post('/login', { email: ' A@x.TEST', password: 'salah' })).status).toBe(429);
  });

  it('email lain gak ikut keblokir', async () => {
    for (let i = 0; i < limits.loginFailedPerEmail.limit + 1; i++) {
      await post('/login', { email: 'a@x.test', password: 'salah' });
    }
    expect((await post('/login', { email: 'b@x.test', password: 'salah' })).status).toBe(401);
  });

  it('login BERHASIL gak dihitung: user sah gak kekunci gara-gara sering login', async () => {
    for (let i = 0; i < limits.loginFailedPerEmail.limit * 3; i++) {
      expect((await post('/login', { email: 'a@x.test', password: 'benar' })).status).toBe(200);
    }
  });

  it('batas per-IP: banyak email beda dari 1 IP tetap kena setelah batas', async () => {
    for (let i = 0; i < limits.loginFailedPerIp.limit; i++) {
      expect((await post('/login', { email: `user${i}@x.test`, password: 'salah' })).status).toBe(401);
    }
    expect((await post('/login', { email: 'user-baru@x.test', password: 'salah' })).status).toBe(429);
  });

  it('forgot-password: semua request dihitung per email (biar gak bisa email-bombing)', async () => {
    for (let i = 0; i < limits.forgotPasswordPerEmail.limit; i++) {
      expect((await post('/forgot', { email: 'a@x.test' })).status).toBe(200);
    }
    expect((await post('/forgot', { email: 'a@x.test' })).status).toBe(429);
    expect((await post('/forgot', { email: 'b@x.test' })).status).toBe(200);
  });

  it('body tanpa email valid gak bikin error (dilempar ke validasi controller)', async () => {
    expect((await post('/login', { password: 'salah' })).status).toBe(401);
    expect((await post('/login', { email: 123, password: 'salah' })).status).toBe(401);
  });
});
