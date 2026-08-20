import { describe, it, expect, beforeEach } from 'vitest';
import { UpdateTenantStatusUseCase } from '@/application/use-cases/UpdateTenantStatusUseCase';
import { AuthenticateUserUseCase } from '@/application/use-cases/AuthenticateUserUseCase';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import {
  createFakeStore,
  FakeTenantRepository,
  FakeUserRepository,
  type FakeStore,
} from '../helpers/fakeRepositories';

describe('Use Case 5: UpdateTenantStatusUseCase', () => {
  let store: FakeStore;
  let updateStatusUseCase: UpdateTenantStatusUseCase;
  let authUseCase: AuthenticateUserUseCase;
  let tenantId: string;

  beforeEach(async () => {
    store = createFakeStore();
    const tenantRepo = new FakeTenantRepository(store) as any;
    const userRepo = new FakeUserRepository(store) as any;

    updateStatusUseCase = new UpdateTenantStatusUseCase(tenantRepo);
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

  it('bisa mengubah status tenant dari ACTIVE ke SUSPENDED', async () => {
    const updated = await updateStatusUseCase.execute(tenantId, 'SUSPENDED');
    expect(updated.status).toBe('SUSPENDED');
  });

  it('melempar error 404 kalau tenantId gak ketemu', async () => {
    await expect(
      updateStatusUseCase.execute('tenant-id-ngasal', 'SUSPENDED')
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it('EFEK BERANTAI ke Use Case 3: tenant di-SUSPEND -> semua percobaan login dari tenant itu ditolak', async () => {
    // Sebelum suspend: login normal harus berhasil
    await expect(
      authUseCase.execute({ email: 'admin@xacademy.test', password: 'rahasia123' })
    ).resolves.toBeDefined();

    // Suspend tenant-nya (ini yang diminta PRD use case #5)
    await updateStatusUseCase.execute(tenantId, 'SUSPENDED');

    // Setelah suspend: login dengan password yang SAMA & BENAR pun harus ditolak
    await expect(
      authUseCase.execute({ email: 'admin@xacademy.test', password: 'rahasia123' })
    ).rejects.toMatchObject({ statusCode: 403 });

    // Diaktifkan lagi -> login normal lagi
    await updateStatusUseCase.execute(tenantId, 'ACTIVE');
    await expect(
      authUseCase.execute({ email: 'admin@xacademy.test', password: 'rahasia123' })
    ).resolves.toBeDefined();
  });
});
