import { describe, it, expect, beforeEach } from 'vitest';
import { CheckTenantSlugUseCase } from '@/application/use-cases/CheckTenantSlugUseCase';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import {
  seedPlan,
  createFakeStore,
  FakeTenantRepository,
  FakeUserRepository,
  FakeEntitlementRepository,
  type FakeStore,
} from '../helpers/fakeRepositories';

describe('Use Case 2: CheckTenantSlugUseCase', () => {
  let store: FakeStore;
  let checkSlugUseCase: CheckTenantSlugUseCase;

  beforeEach(async () => {
    store = createFakeStore();
    seedPlan(store, { id: 'plan-test', name: 'Test Plan', price: 100000, billingCycle: 'monthly' });
    const tenantRepo = new FakeTenantRepository(store) as any;
    checkSlugUseCase = new CheckTenantSlugUseCase(tenantRepo);

    const createUseCase = new CreateTenantWithAdminUseCase(tenantRepo, new FakeUserRepository(store) as any, new FakeEntitlementRepository(store) as any);
    await createUseCase.execute({
      name: 'X Academy',
      slug: 'x-academy',
      adminName: 'Budi',
      adminEmail: 'admin@xacademy.test',
      adminPassword: 'rahasia123',
      planId: 'plan-test',
    });
  });

  it('slug yang sudah dipakai -> available: false', async () => {
    const result = await checkSlugUseCase.execute('x-academy');
    expect(result).toEqual({ slug: 'x-academy', available: false });
  });

  it('slug yang belum pernah dipakai -> available: true', async () => {
    const result = await checkSlugUseCase.execute('belum-pernah-dipakai');
    expect(result).toEqual({ slug: 'belum-pernah-dipakai', available: true });
  });
});
