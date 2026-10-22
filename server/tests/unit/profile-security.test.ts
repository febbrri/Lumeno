import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import bcrypt from 'bcrypt';
import express from 'express';
import type { AddressInfo } from 'net';
import type { Server } from 'http';
import { GetProfileUseCase } from '@/application/use-cases/GetProfileUseCase';
import { UpdateProfileUseCase } from '@/application/use-cases/UpdateProfileUseCase';
import { ChangePasswordUseCase } from '@/application/use-cases/ChangePasswordUseCase';
import { changePasswordSchema, updateProfileSchema } from '@/presentation/dtos/ProfileDTO';
import { createFakeStore, FakeTenantRepository, FakeUserRepository, type FakeStore } from '../helpers/fakeRepositories';

const CURRENT_PASSWORD = 'Lama12345';

describe('Security & Profile (Super Admin)', () => {
  let store: FakeStore;
  let userRepo: FakeUserRepository;
  let tenantRepo: FakeTenantRepository;
  let revokeCalls: string[];
  let events: string[];

  const signToken = (user: { id: string; name: string }) => {
    events.push('sign');
    return `token-${user.id}-${user.name}`;
  };
  const revoker = {
    revokeAll: async (userId: string) => {
      events.push('revoke');
      revokeCalls.push(userId);
    },
  };

  beforeEach(async () => {
    store = createFakeStore();
    userRepo = new FakeUserRepository(store);
    tenantRepo = new FakeTenantRepository(store);
    revokeCalls = [];
    events = [];

    store.tenants.set('hq', {
      id: 'hq',
      name: 'Lumeno HQ',
      slug: 'lumeno-hq',
      logoUrl: null,
      description: null,
      status: 'ACTIVE',
      storageUsedMb: 0,
      createdAt: new Date(),
    });
    store.usersByEmail.set('joshua@lumeno.test', {
      id: 'u-super',
      tenantId: 'hq',
      name: 'Joshua',
      email: 'joshua@lumeno.test',
      passwordHash: await bcrypt.hash(CURRENT_PASSWORD, 4),
      role: 'super_admin',
      status: 'active',
      createdAt: new Date(),
    });
  });

  describe('GetProfileUseCase', () => {
    it('mengambil data terbaru dari database, bukan dari isi token', async () => {
      await userRepo.updateName('u-super', 'Joshua Baru');

      const user = await new GetProfileUseCase(userRepo as any, tenantRepo as any).execute('u-super');
      expect(user).toEqual({
        id: 'u-super',
        name: 'Joshua Baru',
        email: 'joshua@lumeno.test',
        role: 'super_admin',
        tenantId: 'hq',
        tenantSlug: 'lumeno-hq',
      });
      expect(JSON.stringify(user)).not.toContain('passwordHash');
    });

    it('akun tidak ada -> 404', async () => {
      await expect(new GetProfileUseCase(userRepo as any, tenantRepo as any).execute('gak-ada')).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('UpdateProfileUseCase', () => {
    it('mengubah nama dan mengeluarkan token baru yang memuat nama baru', async () => {
      const useCase = new UpdateProfileUseCase(userRepo as any, tenantRepo as any, signToken as any);
      const result = await useCase.execute('u-super', { name: 'Joshua Admin' });

      expect(result.user.name).toBe('Joshua Admin');
      expect(result.token).toBe('token-u-super-Joshua Admin');
      expect(store.usersByEmail.get('joshua@lumeno.test')?.name).toBe('Joshua Admin');
    });

    it('tidak mengubah email, role, maupun password', async () => {
      const before = store.usersByEmail.get('joshua@lumeno.test')!;
      await new UpdateProfileUseCase(userRepo as any, tenantRepo as any, signToken as any).execute('u-super', { name: 'Nama Lain' });
      const after = store.usersByEmail.get('joshua@lumeno.test')!;

      expect(after.email).toBe(before.email);
      expect(after.role).toBe(before.role);
      expect(after.passwordHash).toBe(before.passwordHash);
    });

    it('akun tidak ada -> 404', async () => {
      const useCase = new UpdateProfileUseCase(userRepo as any, tenantRepo as any, signToken as any);
      await expect(useCase.execute('gak-ada', { name: 'X Y' })).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('ChangePasswordUseCase', () => {
    const build = () => new ChangePasswordUseCase(userRepo as any, tenantRepo as any, revoker, signToken as any);

    it('berhasil: hash baru tersimpan, password lama tidak lagi valid, sesi lain dicabut, token baru diberikan', async () => {
      const result = await build().execute('u-super', { currentPassword: CURRENT_PASSWORD, newPassword: 'Baru98765' });

      const stored = store.usersByEmail.get('joshua@lumeno.test')!;
      expect(stored.passwordHash).not.toBe('Baru98765');
      expect(await bcrypt.compare('Baru98765', stored.passwordHash)).toBe(true);
      expect(await bcrypt.compare(CURRENT_PASSWORD, stored.passwordHash)).toBe(false);
      expect(revokeCalls).toEqual(['u-super']);
      expect(result.token).toBe('token-u-super-Joshua');
    });

    it('sesi dicabut SEBELUM token baru dibuat, supaya token baru tidak ikut terbunuh', async () => {
      await build().execute('u-super', { currentPassword: CURRENT_PASSWORD, newPassword: 'Baru98765' });
      expect(events).toEqual(['revoke', 'sign']);
    });

    it('password saat ini salah -> 400, tidak ada yang berubah dan sesi tidak dicabut', async () => {
      const before = store.usersByEmail.get('joshua@lumeno.test')!.passwordHash;

      await expect(build().execute('u-super', { currentPassword: 'Salah12345', newPassword: 'Baru98765' })).rejects.toMatchObject({
        statusCode: 400,
        message: 'Password saat ini salah',
      });

      expect(store.usersByEmail.get('joshua@lumeno.test')!.passwordHash).toBe(before);
      expect(revokeCalls).toHaveLength(0);
    });

    it('password baru sama dengan yang lama -> 400', async () => {
      await expect(build().execute('u-super', { currentPassword: CURRENT_PASSWORD, newPassword: CURRENT_PASSWORD })).rejects.toMatchObject({
        statusCode: 400,
      });
      expect(revokeCalls).toHaveLength(0);
    });

    it('akun tidak ada -> 404', async () => {
      await expect(build().execute('gak-ada', { currentPassword: 'x', newPassword: 'Baru98765' })).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('Validasi input', () => {
    const valid = { currentPassword: CURRENT_PASSWORD, newPassword: 'Baru98765', confirmPassword: 'Baru98765' };

    it('password yang memenuhi aturan diterima', () => {
      expect(changePasswordSchema.safeParse(valid).success).toBe(true);
    });

    it.each([
      ['terlalu pendek', 'Ab1'],
      ['tanpa angka', 'HurufSaja'],
      ['tanpa huruf', '1234567890'],
      ['lebih dari 72 byte', `A1${'x'.repeat(80)}`],
    ])('password baru %s ditolak', (_label, newPassword) => {
      expect(changePasswordSchema.safeParse({ ...valid, newPassword, confirmPassword: newPassword }).success).toBe(false);
    });

    it('konfirmasi password harus sama', () => {
      const result = changePasswordSchema.safeParse({ ...valid, confirmPassword: 'Beda98765' });
      expect(result.success).toBe(false);
      if (!result.success) expect(result.error.issues[0]?.path).toEqual(['confirmPassword']);
    });

    it('password saat ini wajib diisi', () => {
      expect(changePasswordSchema.safeParse({ ...valid, currentPassword: '' }).success).toBe(false);
    });

    it('nama dipangkas spasinya dan tidak boleh kosong', () => {
      expect(updateProfileSchema.parse({ name: '  Joshua  ' }).name).toBe('Joshua');
      expect(updateProfileSchema.safeParse({ name: '   ' }).success).toBe(false);
      expect(updateProfileSchema.safeParse({}).success).toBe(false);
    });
  });
});

describe('changePasswordLimiter', () => {
  let server: Server;
  let baseUrl: string;
  let limit: number;

  beforeEach(async () => {
    vi.resetModules();
    const mod = await import('@/presentation/middleware/rateLimitMiddleware');
    limit = mod.RATE_LIMITS.changePasswordFailedPerUser.limit;

    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      const id = req.headers['x-user-id'];
      if (typeof id === 'string') (req as any).user = { id };
      next();
    });
    app.patch('/password', mod.changePasswordLimiter, (req, res) => {
      if (req.body.password === 'benar') return res.status(200).json({ success: true });
      return res.status(400).json({ success: false, message: 'Password saat ini salah' });
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  const patch = (userId: string, password: string) =>
    fetch(`${baseUrl}/password`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
      body: JSON.stringify({ password }),
    });

  it('menolak setelah batas percobaan GAGAL terlampaui (429)', async () => {
    for (let i = 0; i < limit; i++) {
      expect((await patch('u1', 'salah')).status).toBe(400);
    }
    expect((await patch('u1', 'salah')).status).toBe(429);
    expect((await patch('u1', 'benar')).status).toBe(429);
  });

  it('percobaan yang berhasil tidak dihitung', async () => {
    for (let i = 0; i < limit * 3; i++) {
      expect((await patch('u1', 'benar')).status).toBe(200);
    }
  });

  it('batas dihitung per akun, akun lain tidak ikut terblokir', async () => {
    for (let i = 0; i < limit + 1; i++) await patch('u1', 'salah');

    expect((await patch('u1', 'salah')).status).toBe(429);
    expect((await patch('u2', 'salah')).status).toBe(400);
  });
});
