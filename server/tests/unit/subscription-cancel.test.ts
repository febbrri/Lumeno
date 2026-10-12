import { describe, it, expect, beforeEach } from 'vitest';
import { EntitlementService } from '@/application/services/EntitlementService';
import { UpdateSubscriptionStatusUseCase } from '@/application/use-cases/UpdateSubscriptionStatusUseCase';
import {
  createFakeStore,
  FakeEntitlementRepository,
  seedFeature,
  seedOverride,
  seedPlan,
  seedPlanFeature,
  seedSubscription,
  type FakeStore,
} from '../helpers/fakeRepositories';

describe('Pembatalan langganan mematikan entitlement tenant', () => {
  let store: FakeStore;
  let repo: FakeEntitlementRepository;
  let service: EntitlementService;

  const noCache = {
    lookup: async () => ({ hit: null, slot: null }),
    store: async () => undefined,
    invalidateTenant: async () => undefined,
  };

  beforeEach(() => {
    store = createFakeStore();
    repo = new FakeEntitlementRepository(store);
    service = new EntitlementService(repo as any, noCache as any);

    seedFeature(store, { code: 'analytics', name: 'Analytics', type: 'boolean' });
    seedFeature(store, { code: 'MAX_COURSES', name: 'Course', type: 'quantity' });
    seedPlan(store, { id: 'plan-pro', name: 'Pro', price: 500000, billingCycle: 'monthly' });
    seedPlanFeature(store, { planId: 'plan-pro', featureCode: 'analytics', value: 'true' });
    seedPlanFeature(store, { planId: 'plan-pro', featureCode: 'MAX_COURSES', value: '10' });
    seedSubscription(store, { id: 'sub-a', tenantId: 'tenant-a', planId: 'plan-pro', status: 'active' });
    seedOverride(store, { subscriptionId: 'sub-a', featureCode: 'analytics', value: 'true' });
  });

  it('sebelum dibatalkan: fitur dan kuota tersedia', async () => {
    expect(await service.hasFeature('tenant-a', 'analytics')).toBe(true);
    expect((await service.checkQuota('tenant-a', 'MAX_COURSES', 5)).allowed).toBe(true);
  });

  it('setelah canceled: fitur mati (termasuk yang di-override) dan kuota menolak penambahan baru', async () => {
    await new UpdateSubscriptionStatusUseCase(repo as any).execute('tenant-a', 'canceled');

    expect(await service.hasFeature('tenant-a', 'analytics')).toBe(false);
    expect((await service.check('tenant-a', 'analytics')).source).toBe('none');
    await expect(service.assertWithinQuota('tenant-a', 'MAX_COURSES', 1, 'course')).rejects.toMatchObject({ statusCode: 403 });
  });

  it('diaktifkan lagi (active) -> entitlement kembali normal', async () => {
    const useCase = new UpdateSubscriptionStatusUseCase(repo as any);
    await useCase.execute('tenant-a', 'canceled');
    await useCase.execute('tenant-a', 'active');

    expect(await service.hasFeature('tenant-a', 'analytics')).toBe(true);
    expect(await service.getFeatureValue('tenant-a', 'MAX_COURSES')).toBe(10);
  });

  it('status past_due dan trial tidak ikut dimatikan', async () => {
    const useCase = new UpdateSubscriptionStatusUseCase(repo as any);

    await useCase.execute('tenant-a', 'past_due');
    expect(await service.hasFeature('tenant-a', 'analytics')).toBe(true);

    await useCase.execute('tenant-a', 'trial');
    expect(await service.hasFeature('tenant-a', 'analytics')).toBe(true);
  });
});
