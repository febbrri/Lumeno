import { describe, it, expect, beforeEach } from 'vitest';
import { CreateSubscriptionUseCase } from '@/application/use-cases/CreateSubscriptionUseCase';
import { GetSubscriptionUseCase } from '@/application/use-cases/GetSubscriptionUseCase';
import { UpdateSubscriptionPlanUseCase } from '@/application/use-cases/UpdateSubscriptionPlanUseCase';
import { UpdateSubscriptionStatusUseCase } from '@/application/use-cases/UpdateSubscriptionStatusUseCase';
import { SetSubscriptionOverrideUseCase } from '@/application/use-cases/SetSubscriptionOverrideUseCase';
import { RemoveSubscriptionOverrideUseCase } from '@/application/use-cases/RemoveSubscriptionOverrideUseCase';
import { ListSubscriptionOverridesUseCase } from '@/application/use-cases/ListSubscriptionOverridesUseCase';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import { EntitlementService } from '@/application/services/EntitlementService';
import {
  createFakeStore,
  FakeEntitlementRepository,
  FakeTenantRepository,
  FakeUserRepository,
  seedFeature,
  type FakeStore,
} from '../helpers/fakeRepositories';

describe('Fitur Subscription & Subscription Override', () => {
  let store: FakeStore;
  let entitlementRepo: FakeEntitlementRepository;
  let tenantRepo: FakeTenantRepository;
  let userRepo: FakeUserRepository;
  let tenantId: string;
  let planId: string;

  beforeEach(async () => {
    store = createFakeStore();
    entitlementRepo = new FakeEntitlementRepository(store);
    tenantRepo = new FakeTenantRepository(store);
    userRepo = new FakeUserRepository(store);

    const createTenantUseCase = new CreateTenantWithAdminUseCase(tenantRepo as any, userRepo as any);
    const { tenant } = await createTenantUseCase.execute({
      name: 'X Academy',
      slug: 'x-academy',
      adminName: 'Budi',
      adminEmail: 'admin@x.test',
      adminPassword: 'rahasia123',
    });
    tenantId = tenant.id;

    seedFeature(store, { code: 'analytics', name: 'Analytics', type: 'boolean' });
    seedFeature(store, { code: 'max_student', name: 'Max Student', type: 'quantity' });

    const plan = await entitlementRepo.createPlan({ name: 'Pro', price: 500000, billingCycle: 'monthly' });
    planId = plan.id;
    await entitlementRepo.setPlanFeature(planId, (await entitlementRepo.findFeatureByCode('analytics'))!.id, 'false');
    await entitlementRepo.setPlanFeature(planId, (await entitlementRepo.findFeatureByCode('max_student'))!.id, '500');
  });

  describe('CreateSubscriptionUseCase', () => {
    it('assign plan Pro ke tenant, endDate default dihitung dari billingCycle (monthly = +30 hari)', async () => {
      const useCase = new CreateSubscriptionUseCase(tenantRepo as any, entitlementRepo as any);
      const subscription = await useCase.execute({ tenantId, planId });

      expect(subscription.planId).toBe(planId);
      expect(subscription.status).toBe('trial');

      const diffDays = Math.round((subscription.endDate.getTime() - subscription.startDate.getTime()) / (1000 * 60 * 60 * 24));
      expect(diffDays).toBe(30);
    });

    it('endDate untuk billingCycle yearly dihitung +365 hari', async () => {
      const yearlyPlan = await entitlementRepo.createPlan({ name: 'Enterprise', price: 5000000, billingCycle: 'yearly' });
      const useCase = new CreateSubscriptionUseCase(tenantRepo as any, entitlementRepo as any);
      const subscription = await useCase.execute({ tenantId, planId: yearlyPlan.id });

      const diffDays = Math.round((subscription.endDate.getTime() - subscription.startDate.getTime()) / (1000 * 60 * 60 * 24));
      expect(diffDays).toBe(365);
    });

    it('tenantId gak ketemu -> 404', async () => {
      const useCase = new CreateSubscriptionUseCase(tenantRepo as any, entitlementRepo as any);
      await expect(useCase.execute({ tenantId: 'tenant-ngasal', planId })).rejects.toMatchObject({ statusCode: 404 });
    });

    it('planId gak ketemu -> 404', async () => {
      const useCase = new CreateSubscriptionUseCase(tenantRepo as any, entitlementRepo as any);
      await expect(useCase.execute({ tenantId, planId: 'plan-ngasal' })).rejects.toMatchObject({ statusCode: 404 });
    });

    it('tenant yang udah punya subscription -> ditolak (409), gak boleh dobel', async () => {
      const useCase = new CreateSubscriptionUseCase(tenantRepo as any, entitlementRepo as any);
      await useCase.execute({ tenantId, planId });

      await expect(useCase.execute({ tenantId, planId })).rejects.toMatchObject({ statusCode: 409 });
    });
  });

  describe('GetSubscriptionUseCase', () => {
    it('tenant belum punya subscription -> 404', async () => {
      const useCase = new GetSubscriptionUseCase(entitlementRepo as any);
      await expect(useCase.execute(tenantId)).rejects.toMatchObject({ statusCode: 404 });
    });

    it('nampilin detail subscription lengkap dengan nama plan dan daftar override', async () => {
      const createUseCase = new CreateSubscriptionUseCase(tenantRepo as any, entitlementRepo as any);
      await createUseCase.execute({ tenantId, planId });

      const setOverrideUseCase = new SetSubscriptionOverrideUseCase(entitlementRepo as any);
      await setOverrideUseCase.execute({ tenantId, featureCode: 'analytics', value: true });

      const getUseCase = new GetSubscriptionUseCase(entitlementRepo as any);
      const detail = await getUseCase.execute(tenantId);

      expect(detail.planName).toBe('Pro');
      expect(detail.overrides).toHaveLength(1);
      expect(detail.overrides[0]!.featureCode).toBe('analytics');
    });
  });

  describe('UpdateSubscriptionPlanUseCase', () => {
    it('ganti plan tenant ke plan lain', async () => {
      const createUseCase = new CreateSubscriptionUseCase(tenantRepo as any, entitlementRepo as any);
      await createUseCase.execute({ tenantId, planId });

      const newPlan = await entitlementRepo.createPlan({ name: 'Enterprise', price: 5000000, billingCycle: 'yearly' });
      const useCase = new UpdateSubscriptionPlanUseCase(entitlementRepo as any);
      const updated = await useCase.execute(tenantId, newPlan.id);

      expect(updated.planId).toBe(newPlan.id);
    });

    it('tenant belum punya subscription -> 404', async () => {
      const useCase = new UpdateSubscriptionPlanUseCase(entitlementRepo as any);
      await expect(useCase.execute(tenantId, planId)).rejects.toMatchObject({ statusCode: 404 });
    });

    it('plan tujuan gak ketemu -> 404', async () => {
      const createUseCase = new CreateSubscriptionUseCase(tenantRepo as any, entitlementRepo as any);
      await createUseCase.execute({ tenantId, planId });

      const useCase = new UpdateSubscriptionPlanUseCase(entitlementRepo as any);
      await expect(useCase.execute(tenantId, 'plan-ngasal')).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('UpdateSubscriptionStatusUseCase', () => {
    it('ubah status subscription (mis. trial -> active)', async () => {
      const createUseCase = new CreateSubscriptionUseCase(tenantRepo as any, entitlementRepo as any);
      await createUseCase.execute({ tenantId, planId });

      const useCase = new UpdateSubscriptionStatusUseCase(entitlementRepo as any);
      const updated = await useCase.execute(tenantId, 'active');

      expect(updated.status).toBe('active');
    });

    it('tenant belum punya subscription -> 404', async () => {
      const useCase = new UpdateSubscriptionStatusUseCase(entitlementRepo as any);
      await expect(useCase.execute(tenantId, 'active')).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('SetSubscriptionOverrideUseCase', () => {
    it('bikin override khusus tenant, gak ganggu plan default-nya', async () => {
      const createUseCase = new CreateSubscriptionUseCase(tenantRepo as any, entitlementRepo as any);
      await createUseCase.execute({ tenantId, planId, status: 'active' });

      const useCase = new SetSubscriptionOverrideUseCase(entitlementRepo as any);
      const item = await useCase.execute({ tenantId, featureCode: 'max_student', value: 1000 });

      expect(item.value).toBe(1000);

      const entitlementService = new EntitlementService(entitlementRepo as any);
      expect(await entitlementService.getFeatureValue(tenantId, 'max_student')).toBe(1000);
    });

    it('value gak sesuai type feature -> ditolak (400)', async () => {
      const createUseCase = new CreateSubscriptionUseCase(tenantRepo as any, entitlementRepo as any);
      await createUseCase.execute({ tenantId, planId });

      const useCase = new SetSubscriptionOverrideUseCase(entitlementRepo as any);
      await expect(useCase.execute({ tenantId, featureCode: 'max_student', value: -10 })).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it('tenant belum punya subscription -> 404', async () => {
      const useCase = new SetSubscriptionOverrideUseCase(entitlementRepo as any);
      await expect(useCase.execute({ tenantId, featureCode: 'analytics', value: true })).rejects.toMatchObject({
        statusCode: 404,
      });
    });

    it('featureCode gak ketemu -> 404', async () => {
      const createUseCase = new CreateSubscriptionUseCase(tenantRepo as any, entitlementRepo as any);
      await createUseCase.execute({ tenantId, planId });

      const useCase = new SetSubscriptionOverrideUseCase(entitlementRepo as any);
      await expect(useCase.execute({ tenantId, featureCode: 'gak-ada', value: true })).rejects.toMatchObject({
        statusCode: 404,
      });
    });
  });

  describe('RemoveSubscriptionOverrideUseCase', () => {
    it('override dihapus -> entitlement balik ke value default plan', async () => {
      const createUseCase = new CreateSubscriptionUseCase(tenantRepo as any, entitlementRepo as any);
      await createUseCase.execute({ tenantId, planId, status: 'active' });

      const setOverrideUseCase = new SetSubscriptionOverrideUseCase(entitlementRepo as any);
      await setOverrideUseCase.execute({ tenantId, featureCode: 'analytics', value: true });

      const entitlementService = new EntitlementService(entitlementRepo as any);
      expect(await entitlementService.hasFeature(tenantId, 'analytics')).toBe(true);

      const removeUseCase = new RemoveSubscriptionOverrideUseCase(entitlementRepo as any);
      await removeUseCase.execute(tenantId, 'analytics');

      expect(await entitlementService.hasFeature(tenantId, 'analytics')).toBe(false);
    });

    it('tenant belum punya subscription -> 404', async () => {
      const useCase = new RemoveSubscriptionOverrideUseCase(entitlementRepo as any);
      await expect(useCase.execute(tenantId, 'analytics')).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('ListSubscriptionOverridesUseCase', () => {
    it('nampilin semua override aktif milik tenant', async () => {
      const createUseCase = new CreateSubscriptionUseCase(tenantRepo as any, entitlementRepo as any);
      await createUseCase.execute({ tenantId, planId, status: 'active' });

      const setOverrideUseCase = new SetSubscriptionOverrideUseCase(entitlementRepo as any);
      await setOverrideUseCase.execute({ tenantId, featureCode: 'analytics', value: true });
      await setOverrideUseCase.execute({ tenantId, featureCode: 'max_student', value: 1000 });

      const listUseCase = new ListSubscriptionOverridesUseCase(entitlementRepo as any);
      const overrides = await listUseCase.execute(tenantId);

      expect(overrides).toHaveLength(2);
      expect(overrides.map((o) => o.featureCode).sort()).toEqual(['analytics', 'max_student']);
    });

    it('tenant belum punya subscription -> 404', async () => {
      const useCase = new ListSubscriptionOverridesUseCase(entitlementRepo as any);
      await expect(useCase.execute(tenantId)).rejects.toMatchObject({ statusCode: 404 });
    });
  });
});
