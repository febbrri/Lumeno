import { describe, it, expect, beforeEach } from 'vitest';
import { GetTenantDetailUseCase } from '@/application/use-cases/GetTenantDetailUseCase';
import { EntitlementService } from '@/application/services/EntitlementService';
import { UpdateSubscriptionStatusUseCase } from '@/application/use-cases/UpdateSubscriptionStatusUseCase';
import {
  createFakeStore,
  FakeEntitlementRepository,
  FakeTenantRepository,
  FakeUserRepository,
  seedFeature,
  seedOverride,
  seedPlan,
  seedPlanFeature,
  seedSubscription,
  type FakeStore,
} from '../helpers/fakeRepositories';

const TENANT_ID = 'tenant-a';

describe('GetTenantDetailUseCase (Detail Tenant Super Admin)', () => {
  let store: FakeStore;
  let entitlementRepo: FakeEntitlementRepository;
  let counts: { students: number; courses: number };

  const build = () =>
    new GetTenantDetailUseCase({
      tenantRepository: new FakeTenantRepository(store) as any,
      userRepository: new FakeUserRepository(store) as any,
      entitlementRepository: entitlementRepo as any,
      entitlementService: new EntitlementService(entitlementRepo as any),
      courseRepository: { countByTenant: async () => counts.courses },
      enrollmentRepository: { countActiveByTenant: async () => counts.students },
    });

  beforeEach(() => {
    store = createFakeStore();
    entitlementRepo = new FakeEntitlementRepository(store);
    counts = { students: 80, courses: 3 };

    store.tenants.set(TENANT_ID, {
      id: TENANT_ID,
      name: 'Tenant A',
      slug: 'tenant-a',
      logoUrl: null,
      description: 'Bimbel A',
      status: 'ACTIVE',
      storageUsedMb: 1536,
      createdAt: new Date('2026-01-01'),
    });
    store.usersByEmail.set('admin@a.test', {
      id: 'u-admin',
      tenantId: TENANT_ID,
      name: 'Budi Admin',
      email: 'admin@a.test',
      passwordHash: 'x',
      role: 'tenant_admin',
      status: 'active',
      createdAt: new Date(),
    });
    store.usersByEmail.set('guru@a.test', {
      id: 'u-guru',
      tenantId: TENANT_ID,
      name: 'Bu Guru',
      email: 'guru@a.test',
      passwordHash: 'x',
      role: 'teacher',
      status: 'active',
      createdAt: new Date(),
    });

    seedFeature(store, { code: 'MAX_ACTIVE_STUDENTS', name: 'Siswa Aktif', type: 'quantity' });
    seedFeature(store, { code: 'MAX_COURSES', name: 'Course', type: 'quantity' });
    seedFeature(store, { code: 'MAX_ADMIN_ROLES', name: 'Admin', type: 'quantity' });
    seedFeature(store, { code: 'STORAGE_LIMIT_GB', name: 'Storage', type: 'quantity' });

    seedPlan(store, { id: 'plan-basic', name: 'Basic', price: 300000, billingCycle: 'monthly' });
    seedPlanFeature(store, { planId: 'plan-basic', featureCode: 'MAX_ACTIVE_STUDENTS', value: '100' });
    seedPlanFeature(store, { planId: 'plan-basic', featureCode: 'MAX_COURSES', value: '-1' });
    seedPlanFeature(store, { planId: 'plan-basic', featureCode: 'STORAGE_LIMIT_GB', value: '5' });

    seedSubscription(store, {
      id: 'sub-a',
      tenantId: TENANT_ID,
      planId: 'plan-basic',
      status: 'active',
      priceSnapshot: 300000,
      billingCycleSnapshot: 'monthly',
      startDate: new Date('2026-09-01'),
      endDate: new Date('2026-10-01'),
    });
  });

  it('menampilkan profil, info admin, dan ringkasan subscription tenant', async () => {
    const detail = await build().execute(TENANT_ID);

    expect(detail.tenant).toMatchObject({ id: TENANT_ID, name: 'Tenant A', slug: 'tenant-a', status: 'ACTIVE' });
    expect(detail.admin).toEqual({ id: 'u-admin', name: 'Budi Admin', email: 'admin@a.test' });
    expect(detail.subscription).toMatchObject({
      id: 'sub-a',
      planId: 'plan-basic',
      planName: 'Basic',
      status: 'active',
      priceSnapshot: 300000,
      billingCycleSnapshot: 'monthly',
    });
  });

  it('kuota siswa terbaca "terpakai 80 dari 100" lengkap dengan persentase', async () => {
    const detail = await build().execute(TENANT_ID);
    const students = detail.quotas.find((q) => q.featureCode === 'MAX_ACTIVE_STUDENTS');

    expect(students).toMatchObject({ used: 80, limit: 100, unlimited: false, configured: true, percentUsed: 80, source: 'plan', unit: 'siswa' });
  });

  it('quantity -1 ditandai unlimited dan tanpa persentase', async () => {
    const detail = await build().execute(TENANT_ID);
    const courses = detail.quotas.find((q) => q.featureCode === 'MAX_COURSES');

    expect(courses).toMatchObject({ used: 3, limit: null, unlimited: true, configured: true, percentUsed: null });
  });

  it('storage dikonversi dari MB ke GB dan dibandingkan dengan batas GB', async () => {
    const detail = await build().execute(TENANT_ID);
    const storage = detail.quotas.find((q) => q.featureCode === 'STORAGE_LIMIT_GB');

    expect(storage).toMatchObject({ used: 1.5, limit: 5, percentUsed: 30, unit: 'GB' });
  });

  it('kuota yang tidak diatur di plan ditandai configured=false, bukan error', async () => {
    const detail = await build().execute(TENANT_ID);
    const admins = detail.quotas.find((q) => q.featureCode === 'MAX_ADMIN_ROLES');

    expect(admins).toMatchObject({ used: 2, limit: null, unlimited: false, configured: false, percentUsed: null, source: 'none' });
  });

  it('override per tenant menang atas default plan dan sumbernya terlihat', async () => {
    seedOverride(store, { subscriptionId: 'sub-a', featureCode: 'MAX_ACTIVE_STUDENTS', value: '250' });

    const detail = await build().execute(TENANT_ID);
    const students = detail.quotas.find((q) => q.featureCode === 'MAX_ACTIVE_STUDENTS');

    expect(students).toMatchObject({ limit: 250, source: 'override', percentUsed: 32 });
  });

  it('feature kuota yang belum di-seed di database tidak membuat halaman detail gagal', async () => {
    store.featuresByCode.delete('MAX_COURSES');

    const detail = await build().execute(TENANT_ID);
    expect(detail.quotas).toHaveLength(4);
    expect(detail.quotas.find((q) => q.featureCode === 'MAX_COURSES')).toMatchObject({ configured: false, limit: null });
  });

  it('tenant tanpa subscription dan tanpa admin tetap bisa dilihat', async () => {
    store.subscriptionsByTenantId.delete(TENANT_ID);
    store.usersByEmail.clear();

    const detail = await build().execute(TENANT_ID);
    expect(detail.subscription).toBeNull();
    expect(detail.admin).toBeNull();
    expect(detail.quotas.every((q) => q.configured === false)).toBe(true);
  });

  it('subscription yang dibatalkan membuat semua kuota tampil tidak aktif', async () => {
    await new UpdateSubscriptionStatusUseCase(entitlementRepo as any).execute(TENANT_ID, 'canceled');

    const detail = await build().execute(TENANT_ID);
    expect(detail.subscription?.status).toBe('canceled');
    expect(detail.quotas.every((q) => q.configured === false)).toBe(true);
  });

  it('tenant tidak ada -> 404', async () => {
    await expect(build().execute('gak-ada')).rejects.toMatchObject({ statusCode: 404 });
  });
});
