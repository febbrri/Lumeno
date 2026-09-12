import { describe, it, expect, beforeEach } from 'vitest';
import { UpdateTenantStatusUseCase } from '@/application/use-cases/UpdateTenantStatusUseCase';
import { AuthenticateUserUseCase } from '@/application/use-cases/AuthenticateUserUseCase';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import {
  seedPlan,
  createFakeStore,
  FakeTenantRepository,
  FakeUserRepository,
  FakeEntitlementRepository,
  type FakeStore,
} from '../helpers/fakeRepositories';

describe('Use Case 5: UpdateTenantStatusUseCase', () => {
  let store: FakeStore;
  let updateStatusUseCase: UpdateTenantStatusUseCase;
  let authUseCase: AuthenticateUserUseCase;
  let tenantId: string;

  beforeEach(async () => {
    store = createFakeStore();
    seedPlan(store, { id: 'plan-test', name: 'Test Plan', price: 100000, billingCycle: 'monthly' });
    const tenantRepo = new FakeTenantRepository(store) as any;
    const userRepo = new FakeUserRepository(store) as any;

    updateStatusUseCase = new UpdateTenantStatusUseCase(tenantRepo);
    authUseCase = new AuthenticateUserUseCase(userRepo, tenantRepo);

    const createUseCase = new CreateTenantWithAdminUseCase(tenantRepo, userRepo, new FakeEntitlementRepository(store) as any);
    const { tenant } = await createUseCase.execute({
      name: 'X Academy',
      slug: 'x-academy',
      adminName: 'Budi Admin',
      adminEmail: 'admin@xacademy.test',
      adminPassword: 'rahasia123',
      planId: 'plan-test',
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
    await expect(
      authUseCase.execute({ email: 'admin@xacademy.test', password: 'rahasia123' })
    ).resolves.toBeDefined();

    await updateStatusUseCase.execute(tenantId, 'SUSPENDED');

    await expect(
      authUseCase.execute({ email: 'admin@xacademy.test', password: 'rahasia123' })
    ).rejects.toMatchObject({ statusCode: 403 });

    await updateStatusUseCase.execute(tenantId, 'ACTIVE');
    await expect(
      authUseCase.execute({ email: 'admin@xacademy.test', password: 'rahasia123' })
    ).resolves.toBeDefined();
  });
});
