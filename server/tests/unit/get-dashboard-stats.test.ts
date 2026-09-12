import { describe, it, expect, beforeEach } from 'vitest';
import { GetDashboardStatsUseCase } from '@/application/use-cases/GetDashboardStatsUseCase';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import { UpdateTenantStatusUseCase } from '@/application/use-cases/UpdateTenantStatusUseCase';
import {
  createFakeStore,
  FakeTenantRepository,
  FakeUserRepository,
  FakeDashboardRepository,
  seedPlan,
  seedSubscription,
  FakeEntitlementRepository,
  type FakeStore,
} from '../helpers/fakeRepositories';

describe('Use Case Baru: GetDashboardStatsUseCase (Layar Dashboard SuperAdmin)', () => {
  let store: FakeStore;
  let statsUseCase: GetDashboardStatsUseCase;

  beforeEach(async () => {
    store = createFakeStore();
    seedPlan(store, { id: 'plan-test', name: 'Test Plan', price: 100000, billingCycle: 'monthly' });
    const tenantRepo = new FakeTenantRepository(store) as any;
    const createUseCase = new CreateTenantWithAdminUseCase(tenantRepo, new FakeUserRepository(store) as any, new FakeEntitlementRepository(store) as any);
    const updateStatusUseCase = new UpdateTenantStatusUseCase(tenantRepo);
    statsUseCase = new GetDashboardStatsUseCase(new FakeDashboardRepository(store) as any);

    const { tenant: t1 } = await createUseCase.execute({
      name: 'X Academy', slug: 'x-academy',
      adminName: 'Budi', adminEmail: 'admin@x.test', adminPassword: 'rahasia123',
      planId: 'plan-test',
    });
    await createUseCase.execute({
      name: 'Y Academy', slug: 'y-academy',
      adminName: 'Sari', adminEmail: 'admin@y.test', adminPassword: 'rahasia123',
      planId: 'plan-test',
    });
    const { tenant: t3 } = await createUseCase.execute({
      name: 'Z Bootcamp', slug: 'z-bootcamp',
      adminName: 'Dedi', adminEmail: 'admin@z.test', adminPassword: 'rahasia123',
      planId: 'plan-test',
    });

    await updateStatusUseCase.execute(t3.id, 'SUSPENDED');

    seedPlan(store, { id: 'plan-basic', name: 'Basic', price: 300000, billingCycle: 'monthly' });
    seedPlan(store, { id: 'plan-enterprise', name: 'Enterprise', price: 12000000, billingCycle: 'yearly' });
    seedSubscription(store, { tenantId: t1.id, planId: 'plan-basic', status: 'active' });
    const t2 = [...store.tenants.values()].find((t) => t.slug === 'y-academy')!;
    seedSubscription(store, { tenantId: t2.id, planId: 'plan-enterprise', status: 'trial' });
    seedSubscription(store, { tenantId: t3.id, planId: 'plan-test', status: 'canceled' });
  });

  it('totalTenants, activeTenants, suspendedTenants kehitung bener', async () => {
    const stats = await statsUseCase.execute();

    expect(stats.totalTenants).toBe(3);
    expect(stats.activeTenants).toBe(2);
    expect(stats.suspendedTenants).toBe(1);
  });

  it('totalUsers ngitung semua admin yang udah dibikin', async () => {
    const stats = await statsUseCase.execute();
    expect(stats.totalUsers).toBe(3);
  });

  it('MRR cuma ngitung subscription yang statusnya active (bukan trial), plan yearly dinormalisasi per bulan', async () => {
    const stats = await statsUseCase.execute();

    expect(stats.mrr).toBe(300000);
  });
});
