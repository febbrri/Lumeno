import { describe, it, expect, beforeEach } from 'vitest';
import { GetTenantProfileUseCase } from '@/application/use-cases/GetTenantProfileUseCase';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import {
  seedPlan,
  createFakeStore,
  FakeTenantRepository,
  FakeUserRepository,
  FakeEntitlementRepository,
  type FakeStore,
} from '../helpers/fakeRepositories';

describe('Use Case 4: GetTenantProfileUseCase', () => {
  let store: FakeStore;
  let getProfileUseCase: GetTenantProfileUseCase;
  let tenantId: string;

  beforeEach(async () => {
    store = createFakeStore();
    seedPlan(store, { id: 'plan-test', name: 'Test Plan', price: 100000, billingCycle: 'monthly' });
    const tenantRepo = new FakeTenantRepository(store) as any;
    getProfileUseCase = new GetTenantProfileUseCase(tenantRepo);

    const createUseCase = new CreateTenantWithAdminUseCase(tenantRepo, new FakeUserRepository(store) as any, new FakeEntitlementRepository(store) as any);
    const { tenant } = await createUseCase.execute({
      name: 'X Academy',
      slug: 'x-academy',
      logoUrl: 'https://example.com/logo.png',
      description: 'Lembaga bimbel terbaik se-Jaksel',
      adminName: 'Budi',
      adminEmail: 'admin@xacademy.test',
      adminPassword: 'rahasia123',
      planId: 'plan-test',
    });
    tenantId = tenant.id;
  });

  it('mengembalikan name, logoUrl, description yang sesuai dengan yang didaftarkan', async () => {
    const profile = await getProfileUseCase.execute(tenantId);

    expect(profile).toEqual({
      name: 'X Academy',
      logoUrl: 'https://example.com/logo.png',
      description: 'Lembaga bimbel terbaik se-Jaksel',
    });
  });

  it('melempar error 404 kalau tenantId gak ketemu', async () => {
    await expect(getProfileUseCase.execute('tenant-id-ngasal')).rejects.toMatchObject({
      statusCode: 404,
    });
  });
});
