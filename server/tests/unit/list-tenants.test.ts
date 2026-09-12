import { describe, it, expect, beforeEach } from 'vitest';
import { ListTenantsUseCase } from '@/application/use-cases/ListTenantsUseCase';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import {
  createFakeStore,
  FakeTenantRepository,
  FakeUserRepository,
  seedPlan,
  seedSubscription,
  FakeEntitlementRepository,
  type FakeStore,
} from '../helpers/fakeRepositories';

describe('Use Case Baru: ListTenantsUseCase (Layar Tenant Management)', () => {
  let store: FakeStore;
  let listUseCase: ListTenantsUseCase;

  beforeEach(async () => {
    store = createFakeStore();
    seedPlan(store, { id: 'plan-test', name: 'Test Plan', price: 100000, billingCycle: 'monthly' });
    const tenantRepo = new FakeTenantRepository(store) as any;
    listUseCase = new ListTenantsUseCase(tenantRepo);

    const createUseCase = new CreateTenantWithAdminUseCase(tenantRepo, new FakeUserRepository(store) as any, new FakeEntitlementRepository(store) as any);

    await createUseCase.execute({
      name: 'X Academy', slug: 'x-academy',
      adminName: 'Budi', adminEmail: 'admin@x.test', adminPassword: 'rahasia123',
      planId: 'plan-test',
    });
    const { tenant: yAcademy } = await createUseCase.execute({
      name: 'Y Academy', slug: 'y-academy',
      adminName: 'Sari', adminEmail: 'admin@y.test', adminPassword: 'rahasia123',
      planId: 'plan-test',
    });
    await createUseCase.execute({
      name: 'Z Bootcamp', slug: 'z-bootcamp',
      adminName: 'Dedi', adminEmail: 'admin@z.test', adminPassword: 'rahasia123',
      planId: 'plan-test',
    });

    seedPlan(store, { id: 'plan-pro', name: 'Pro', price: 500000, billingCycle: 'monthly' });
    seedSubscription(store, { tenantId: yAcademy.id, planId: 'plan-pro', status: 'active' });
  });

  it('nampilin plan name masing-masing tenant sesuai yang di-assign', async () => {
    const result = await listUseCase.execute({});

    const xAcademy = result.items.find((t) => t.slug === 'x-academy')!;
    const yAcademy = result.items.find((t) => t.slug === 'y-academy')!;

    expect(xAcademy.planName).toBe('Test Plan');
    expect(yAcademy.planName).toBe('Pro');
  });

  it('search cocok ke nama ATAU slug', async () => {
    const bySlug = await listUseCase.execute({ search: 'z-boot' });
    expect(bySlug.items.map((t) => t.slug)).toEqual(['z-bootcamp']);

    const byName = await listUseCase.execute({ search: 'academy' });
    expect(byName.items.map((t) => t.slug).sort()).toEqual(['x-academy', 'y-academy']);
  });

  it('pagination: limit 2 -> halaman 1 dapet 2 item, totalPages kehitung bener', async () => {
    const page1 = await listUseCase.execute({ page: 1, limit: 2 });
    expect(page1.items).toHaveLength(2);
    expect(page1.pagination).toMatchObject({ currentPage: 1, totalItems: 3, totalPages: 2 });

    const page2 = await listUseCase.execute({ page: 2, limit: 2 });
    expect(page2.items).toHaveLength(1);
  });

  it('limit di atas 100 dipotong ke 100 (guard rail)', async () => {
    const result = await listUseCase.execute({ limit: 9999 });
    expect(result.pagination.limit).toBe(100);
  });
});
