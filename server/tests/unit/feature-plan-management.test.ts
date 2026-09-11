import { describe, it, expect, beforeEach } from 'vitest';
import { CreateFeatureUseCase } from '@/application/use-cases/CreateFeatureUseCase';
import { ListFeaturesUseCase } from '@/application/use-cases/ListFeaturesUseCase';
import { CreatePlanUseCase } from '@/application/use-cases/CreatePlanUseCase';
import { GetPlanUseCase } from '@/application/use-cases/GetPlanUseCase';
import { SetPlanFeatureUseCase } from '@/application/use-cases/SetPlanFeatureUseCase';
import { RemovePlanFeatureUseCase } from '@/application/use-cases/RemovePlanFeatureUseCase';
import { createFakeStore, FakeEntitlementRepository, seedFeature, type FakeStore } from '../helpers/fakeRepositories';

describe('Fitur Feature & Plan Management', () => {
  let store: FakeStore;
  let entitlementRepo: FakeEntitlementRepository;

  beforeEach(() => {
    store = createFakeStore();
    entitlementRepo = new FakeEntitlementRepository(store);
  });

  describe('CreateFeatureUseCase', () => {
    it('berhasil bikin feature baru dengan type-nya', async () => {
      const useCase = new CreateFeatureUseCase(entitlementRepo as any);
      const feature = await useCase.execute({ code: 'analytics', name: 'Analytics', type: 'boolean' });

      expect(feature.code).toBe('analytics');
      expect(feature.type).toBe('boolean');
      expect(feature.id).toBeTruthy();
    });

    it('code yang udah dipakai feature lain -> 409', async () => {
      const useCase = new CreateFeatureUseCase(entitlementRepo as any);
      await useCase.execute({ code: 'analytics', name: 'Analytics', type: 'boolean' });

      await expect(useCase.execute({ code: 'analytics', name: 'Analytics Lain', type: 'custom' })).rejects.toMatchObject({
        statusCode: 409,
      });
    });
  });

  describe('ListFeaturesUseCase', () => {
    it('nampilin semua feature yang udah dibuat', async () => {
      const createUseCase = new CreateFeatureUseCase(entitlementRepo as any);
      await createUseCase.execute({ code: 'analytics', name: 'Analytics', type: 'boolean' });
      await createUseCase.execute({ code: 'max_student', name: 'Max Student', type: 'quantity' });

      const listUseCase = new ListFeaturesUseCase(entitlementRepo as any);
      const result = await listUseCase.execute();

      expect(result).toHaveLength(2);
      expect(result.map((f) => f.code).sort()).toEqual(['analytics', 'max_student']);
    });
  });

  describe('CreatePlanUseCase', () => {
    beforeEach(() => {
      seedFeature(store, { code: 'analytics', name: 'Analytics', type: 'boolean' });
      seedFeature(store, { code: 'max_student', name: 'Max Student', type: 'quantity' });
    });

    it('bikin plan Pro langsung dengan Analytics=false, Max Student=500', async () => {
      const useCase = new CreatePlanUseCase(entitlementRepo as any);
      const plan = await useCase.execute({
        name: 'Pro',
        price: 500000,
        billingCycle: 'monthly',
        features: [
          { featureCode: 'analytics', value: false },
          { featureCode: 'max_student', value: 500 },
        ],
      });

      expect(plan.name).toBe('Pro');
      const analytics = plan.features.find((f) => f.featureCode === 'analytics');
      const maxStudent = plan.features.find((f) => f.featureCode === 'max_student');
      expect(analytics?.value).toBe(false);
      expect(maxStudent?.value).toBe(500);
    });

    it('featureCode yang gak terdaftar pas bikin plan -> 404', async () => {
      const useCase = new CreatePlanUseCase(entitlementRepo as any);
      await expect(
        useCase.execute({ name: 'Pro', price: 500000, billingCycle: 'monthly', features: [{ featureCode: 'gak-ada', value: true }] })
      ).rejects.toMatchObject({ statusCode: 404 });
    });

    it('value yang gak sesuai type feature -> ditolak (400)', async () => {
      const useCase = new CreatePlanUseCase(entitlementRepo as any);
      await expect(
        useCase.execute({ name: 'Pro', price: 500000, billingCycle: 'monthly', features: [{ featureCode: 'analytics', value: 'yes' }] })
      ).rejects.toMatchObject({ statusCode: 400 });
    });
  });

  describe('GetPlanUseCase', () => {
    it('planId yang gak ketemu -> 404', async () => {
      const useCase = new GetPlanUseCase(entitlementRepo as any);
      await expect(useCase.execute('plan-ngasal')).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('SetPlanFeatureUseCase', () => {
    let planId: string;

    beforeEach(async () => {
      seedFeature(store, { code: 'analytics', name: 'Analytics', type: 'boolean' });
      seedFeature(store, { code: 'max_student', name: 'Max Student', type: 'quantity' });
      seedFeature(store, { code: 'support_tier', name: 'Support Tier', type: 'custom' });

      const plan = await entitlementRepo.createPlan({ name: 'Pro', price: 500000, billingCycle: 'monthly' });
      planId = plan.id;
    });

    it('set value boolean yang valid', async () => {
      const useCase = new SetPlanFeatureUseCase(entitlementRepo as any);
      const item = await useCase.execute({ planId, featureCode: 'analytics', value: false });
      expect(item.value).toBe(false);
    });

    it('set ulang value yang sama -> upsert, bukan bikin row baru', async () => {
      const useCase = new SetPlanFeatureUseCase(entitlementRepo as any);
      await useCase.execute({ planId, featureCode: 'max_student', value: 500 });
      await useCase.execute({ planId, featureCode: 'max_student', value: 750 });

      const getUseCase = new GetPlanUseCase(entitlementRepo as any);
      const plan = await getUseCase.execute(planId);
      const maxStudentEntries = plan.features.filter((f) => f.featureCode === 'max_student');

      expect(maxStudentEntries).toHaveLength(1);
      expect(maxStudentEntries[0]!.value).toBe(750);
    });

    it('feature boolean dikasih value string -> ditolak (400)', async () => {
      const useCase = new SetPlanFeatureUseCase(entitlementRepo as any);
      await expect(useCase.execute({ planId, featureCode: 'analytics', value: 'true' as any })).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it('feature quantity dikasih angka negatif -> ditolak (400)', async () => {
      const useCase = new SetPlanFeatureUseCase(entitlementRepo as any);
      await expect(useCase.execute({ planId, featureCode: 'max_student', value: -5 })).rejects.toMatchObject({ statusCode: 400 });
    });

    it('feature quantity dikasih angka desimal -> ditolak (400)', async () => {
      const useCase = new SetPlanFeatureUseCase(entitlementRepo as any);
      await expect(useCase.execute({ planId, featureCode: 'max_student', value: 12.5 })).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it('feature custom dikasih string kosong -> ditolak (400)', async () => {
      const useCase = new SetPlanFeatureUseCase(entitlementRepo as any);
      await expect(useCase.execute({ planId, featureCode: 'support_tier', value: '  ' })).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it('featureCode gak ketemu -> 404', async () => {
      const useCase = new SetPlanFeatureUseCase(entitlementRepo as any);
      await expect(useCase.execute({ planId, featureCode: 'gak-ada', value: true })).rejects.toMatchObject({ statusCode: 404 });
    });

    it('planId gak ketemu -> 404', async () => {
      const useCase = new SetPlanFeatureUseCase(entitlementRepo as any);
      await expect(useCase.execute({ planId: 'plan-ngasal', featureCode: 'analytics', value: true })).rejects.toMatchObject({
        statusCode: 404,
      });
    });
  });

  describe('RemovePlanFeatureUseCase', () => {
    it('feature yang dihapus dari plan gak lagi muncul di listPlanFeatures', async () => {
      seedFeature(store, { code: 'analytics', name: 'Analytics', type: 'boolean' });
      const plan = await entitlementRepo.createPlan({ name: 'Pro', price: 500000, billingCycle: 'monthly' });

      const setUseCase = new SetPlanFeatureUseCase(entitlementRepo as any);
      await setUseCase.execute({ planId: plan.id, featureCode: 'analytics', value: true });

      const removeUseCase = new RemovePlanFeatureUseCase(entitlementRepo as any);
      await removeUseCase.execute(plan.id, 'analytics');

      const getUseCase = new GetPlanUseCase(entitlementRepo as any);
      const updated = await getUseCase.execute(plan.id);
      expect(updated.features).toHaveLength(0);
    });

    it('featureCode gak ketemu -> 404', async () => {
      const plan = await entitlementRepo.createPlan({ name: 'Pro', price: 500000, billingCycle: 'monthly' });
      const useCase = new RemovePlanFeatureUseCase(entitlementRepo as any);
      await expect(useCase.execute(plan.id, 'gak-ada')).rejects.toMatchObject({ statusCode: 404 });
    });
  });
});
