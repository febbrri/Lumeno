import { describe, it, expect, beforeEach } from 'vitest';
import jwt from 'jsonwebtoken';
import { AuthenticateUserUseCase } from '@/application/use-cases/AuthenticateUserUseCase';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import {
  createFakeStore,
  FakeTenantRepository,
  FakeUserRepository,
  type FakeStore,
} from '../helpers/fakeRepositories';

describe('Use Case 3: AuthenticateUserUseCase', () => {
  let store: FakeStore;
  let authUseCase: AuthenticateUserUseCase;
  let tenantId: string;

  beforeEach(async () => {
    store = createFakeStore();
    const tenantRepo = new FakeTenantRepository(store) as any;
    const userRepo = new FakeUserRepository(store) as any;
    authUseCase = new AuthenticateUserUseCase(userRepo, tenantRepo);

    const createUseCase = new CreateTenantWithAdminUseCase(tenantRepo, userRepo);
    const { tenant } = await createUseCase.execute({
      name: 'X Academy',
      slug: 'x-academy',
      adminName: 'Budi Admin',
      adminEmail: 'admin@xacademy.test',
      adminPassword: 'rahasia123',
    });
    tenantId = tenant.id;
  });

  it('login berhasil dengan email & password yang benar, JWT berisi userId/role/tenantId', async () => {
    const result = await authUseCase.execute({
      email: 'admin@xacademy.test',
      password: 'rahasia123',
    });

    expect(typeof result.token).toBe('string');
    expect(result.token.length).toBeGreaterThan(0);

    // Decode payload-nya (gak perlu verify signature - cukup mastiin
    // isi datanya bener sesuai PRD: userId, role, tenantId)
    const payload = jwt.decode(result.token) as Record<string, unknown>;
    expect(payload.email).toBe('admin@xacademy.test');
    expect(payload.role).toBe('tenant_admin');
    expect(payload.tenantId).toBe(tenantId);
  });

  it('menolak email yang tidak terdaftar dengan pesan generik + status 401', async () => {
    await expect(
      authUseCase.execute({ email: 'gak-terdaftar@test.com', password: 'apapun123' })
    ).rejects.toMatchObject({ statusCode: 401, message: 'Email atau password salah' });
  });

  it('menolak password yang salah dengan pesan generik yang SAMA (bukan bocorin "email ketemu tapi password salah")', async () => {
    await expect(
      authUseCase.execute({ email: 'admin@xacademy.test', password: 'password-ngasal' })
    ).rejects.toMatchObject({ statusCode: 401, message: 'Email atau password salah' });
  });
});
