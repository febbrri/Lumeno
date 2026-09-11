import { describe, it, expect, beforeEach } from 'vitest';
import { EntitlementService } from '@/application/services/EntitlementService';
import {
  createFakeStore,
  FakeEntitlementRepository,
  seedFeature,
  seedPlan,
  seedSubscription,
  seedPlanFeature,
  seedOverride,
  type FakeStore,
} from '../helpers/fakeRepositories';




describe('EntitlementService - effective entitlement (override > plan)', () => {
  let store: FakeStore;
  let entitlementRepo: FakeEntitlementRepository;
  let service: EntitlementService;

  const tenantAId = 'tenant-a';
  const tenantBId = 'tenant-b';
  const planId = 'plan-pro';

  beforeEach(() => {
    store = createFakeStore();
    entitlementRepo = new FakeEntitlementRepository(store);
    service = new EntitlementService(entitlementRepo as any);

    seedFeature(store, { code: 'analytics', name: 'Analytics', type: 'boolean' });
    seedFeature(store, { code: 'max_student', name: 'Max Student', type: 'quantity' });
    seedFeature(store, { code: 'support_tier', name: 'Support Tier', type: 'custom' });

    seedPlan(store, { id: planId, name: 'Pro', price: 500000, billingCycle: 'monthly' });
    seedPlanFeature(store, { planId, featureCode: 'analytics', value: 'false' });
    seedPlanFeature(store, { planId, featureCode: 'max_student', value: '500' });
    seedPlanFeature(store, { planId, featureCode: 'support_tier', value: 'standard' });

    
    seedSubscription(store, { id: 'sub-b', tenantId: tenantBId, planId, status: 'active' });

    
    seedSubscription(store, { id: 'sub-a', tenantId: tenantAId, planId, status: 'active' });
    seedOverride(store, { subscriptionId: 'sub-a', featureCode: 'analytics', value: 'true' });
    seedOverride(store, { subscriptionId: 'sub-a', featureCode: 'max_student', value: '1000' });
  });

  it('tenant tanpa override -> pakai value default dari plan', async () => {
    expect(await service.hasFeature(tenantBId, 'analytics')).toBe(false);
    expect(await service.getFeatureValue(tenantBId, 'max_student')).toBe(500);
    expect(await service.getFeatureValue(tenantBId, 'support_tier')).toBe('standard');
  });

  it('tenant dengan override -> override menang dibanding plan', async () => {
    expect(await service.hasFeature(tenantAId, 'analytics')).toBe(true);
    expect(await service.getFeatureValue(tenantAId, 'max_student')).toBe(1000);
  });

  it('feature yang gak di-override tetap fallback ke plan meski tenant lain punya override', async () => {
    expect(await service.getFeatureValue(tenantAId, 'support_tier')).toBe('standard');
  });

  it('check() melaporkan source resolusi yang benar (override vs plan)', async () => {
    const overrideResult = await service.check(tenantAId, 'analytics');
    expect(overrideResult).toMatchObject({ hasFeature: true, value: true, source: 'override' });

    const planResult = await service.check(tenantBId, 'analytics');
    expect(planResult).toMatchObject({ hasFeature: false, value: false, source: 'plan' });
  });

  it('quantity 0 di plan -> hasFeature false tapi getFeatureValue tetap 0 (bukan null)', async () => {
    seedPlanFeature(store, { planId, featureCode: 'max_student', value: '0' });
    seedSubscription(store, { id: 'sub-c', tenantId: 'tenant-c', planId, status: 'active' });

    expect(await service.hasFeature('tenant-c', 'max_student')).toBe(false);
    expect(await service.getFeatureValue('tenant-c', 'max_student')).toBe(0);
  });

  it('tenant belum punya subscription sama sekali -> hasFeature false, value null, source none', async () => {
    const result = await service.check('tenant-tanpa-subscription', 'analytics');
    expect(result).toMatchObject({ hasFeature: false, value: null, source: 'none' });
  });

  it('plan tenant gak nyertain feature tersebut sama sekali -> dianggap gak tersedia', async () => {
    seedFeature(store, { code: 'white_label', name: 'White Label', type: 'boolean' });
    const result = await service.check(tenantBId, 'white_label');
    expect(result).toMatchObject({ hasFeature: false, value: null, source: 'none' });
  });

  it('featureCode yang gak terdaftar sama sekali -> 404', async () => {
    await expect(service.check(tenantBId, 'fitur-ngasal')).rejects.toMatchObject({ statusCode: 404 });
  });
});
