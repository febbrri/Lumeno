import { describe, it, expect, beforeEach } from 'vitest';
import { CreatePlanUseCase } from '@/application/use-cases/CreatePlanUseCase';
import { UpdatePlanUseCase } from '@/application/use-cases/UpdatePlanUseCase';
import { UpdatePlanStatusUseCase } from '@/application/use-cases/UpdatePlanStatusUseCase';
import { ListPlansUseCase } from '@/application/use-cases/ListPlansUseCase';
import { CreateSubscriptionUseCase } from '@/application/use-cases/CreateSubscriptionUseCase';
import { UpdateSubscriptionPlanUseCase } from '@/application/use-cases/UpdateSubscriptionPlanUseCase';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import { EntitlementService } from '@/application/services/EntitlementService';
import { createPlanSchema, updatePlanSchema, updatePlanStatusSchema } from '@/presentation/dtos/EntitlementDTO';
import {
  createFakeStore,
  FakeEntitlementRepository,
  FakeTenantRepository,
  FakeUserRepository,
  seedFeature,
  seedPlan,
  seedPlanFeature,
  seedSubscription,
  type FakeStore,
} from '../helpers/fakeRepositories';

describe('Plan Configuration (Super Admin)', () => {
  let store: FakeStore;
  let entitlementRepo: FakeEntitlementRepository;

  beforeEach(() => {
    store = createFakeStore();
    entitlementRepo = new FakeEntitlementRepository(store);
    seedFeature(store, { code: 'analytics', name: 'Analytics', type: 'boolean' });
    seedFeature(store, { code: 'max_student', name: 'Max Student', type: 'quantity' });
  });

  describe('UpdatePlanUseCase', () => {
    beforeEach(() => {
      seedPlan(store, { id: 'plan-basic', name: 'Basic', price: 300000, billingCycle: 'monthly', description: 'Paket dasar' });
      seedPlan(store, { id: 'plan-premium', name: 'Premium', price: 900000, billingCycle: 'monthly' });
      seedPlanFeature(store, { planId: 'plan-basic', featureCode: 'max_student', value: '100' });
    });

    it('mengubah harga, siklus penagihan, dan deskripsi tanpa menyentuh field lain', async () => {
      const useCase = new UpdatePlanUseCase(entitlementRepo as any);
      const result = await useCase.execute('plan-basic', { price: 350000, billingCycle: 'yearly', description: 'Paket dasar v2' });

      expect(result).toMatchObject({
        id: 'plan-basic',
        name: 'Basic',
        price: 350000,
        billingCycle: 'yearly',
        description: 'Paket dasar v2',
        status: 'active',
      });
    });

    it('mengembalikan fitur plan agar UI bisa langsung refresh', async () => {
      const useCase = new UpdatePlanUseCase(entitlementRepo as any);
      const result = await useCase.execute('plan-basic', { name: 'Basic Plus' });

      expect(result.features).toHaveLength(1);
      expect(result.features[0]).toMatchObject({ featureCode: 'max_student', value: 100 });
    });

    it('description boleh dikosongkan dengan null', async () => {
      const useCase = new UpdatePlanUseCase(entitlementRepo as any);
      const result = await useCase.execute('plan-basic', { description: null });
      expect(result.description).toBeNull();
    });

    it('nama yang sudah dipakai plan lain -> 409 (tanpa peduli huruf besar/kecil)', async () => {
      const useCase = new UpdatePlanUseCase(entitlementRepo as any);
      await expect(useCase.execute('plan-basic', { name: 'premium' })).rejects.toMatchObject({ statusCode: 409 });
    });

    it('mengirim nama yang sama dengan plan itu sendiri tidak dianggap duplikat', async () => {
      const useCase = new UpdatePlanUseCase(entitlementRepo as any);
      const result = await useCase.execute('plan-basic', { name: 'Basic', price: 310000 });
      expect(result.price).toBe(310000);
    });

    it('plan tidak ada -> 404', async () => {
      const useCase = new UpdatePlanUseCase(entitlementRepo as any);
      await expect(useCase.execute('gak-ada', { price: 1 })).rejects.toMatchObject({ statusCode: 404 });
    });

    it('mengubah harga plan TIDAK mengubah harga yang sudah dikunci di subscription tenant lama', async () => {
      seedSubscription(store, {
        tenantId: 'tenant-a',
        planId: 'plan-basic',
        status: 'active',
        priceSnapshot: 300000,
        billingCycleSnapshot: 'monthly',
      });

      await new UpdatePlanUseCase(entitlementRepo as any).execute('plan-basic', { price: 999000 });

      const subscription = await entitlementRepo.findSubscriptionByTenantId('tenant-a');
      expect(subscription?.priceSnapshot).toBe(300000);
    });
  });

  describe('UpdatePlanStatusUseCase (Inactive / Archive, tanpa delete)', () => {
    beforeEach(() => {
      seedPlan(store, { id: 'plan-basic', name: 'Basic', price: 300000, billingCycle: 'monthly' });
    });

    it('bisa di-set inactive, archived, lalu diaktifkan lagi', async () => {
      const useCase = new UpdatePlanStatusUseCase(entitlementRepo as any);

      expect((await useCase.execute('plan-basic', 'inactive')).status).toBe('inactive');
      expect((await useCase.execute('plan-basic', 'archived')).status).toBe('archived');
      expect((await useCase.execute('plan-basic', 'active')).status).toBe('active');
    });

    it('plan yang di-archive tetap ada di data (tidak terhapus)', async () => {
      await new UpdatePlanStatusUseCase(entitlementRepo as any).execute('plan-basic', 'archived');
      expect(await entitlementRepo.findPlanById('plan-basic')).not.toBeNull();
    });

    it('plan tidak ada -> 404', async () => {
      const useCase = new UpdatePlanStatusUseCase(entitlementRepo as any);
      await expect(useCase.execute('gak-ada', 'archived')).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('ListPlansUseCase', () => {
    beforeEach(() => {
      seedPlan(store, { id: 'plan-premium', name: 'Premium', price: 900000, billingCycle: 'monthly' });
      seedPlan(store, { id: 'plan-basic', name: 'Basic', price: 300000, billingCycle: 'monthly' });
      seedPlan(store, { id: 'plan-old', name: 'Legacy', price: 100000, billingCycle: 'monthly', status: 'archived' });
      seedPlanFeature(store, { planId: 'plan-basic', featureCode: 'max_student', value: '100' });
      seedPlanFeature(store, { planId: 'plan-premium', featureCode: 'analytics', value: 'true' });
    });

    it('menampilkan semua plan beserta status dan fiturnya, urut dari harga termurah', async () => {
      const result = await new ListPlansUseCase(entitlementRepo as any).execute();

      expect(result.map((p) => p.name)).toEqual(['Legacy', 'Basic', 'Premium']);
      expect(result.find((p) => p.name === 'Legacy')?.status).toBe('archived');
      expect(result.find((p) => p.name === 'Basic')?.features[0]).toMatchObject({ featureCode: 'max_student', value: 100 });
      expect(result.find((p) => p.name === 'Premium')?.features[0]).toMatchObject({ featureCode: 'analytics', value: true });
    });

    it('bisa difilter berdasarkan status', async () => {
      const active = await new ListPlansUseCase(entitlementRepo as any).execute({ status: 'active' });
      expect(active.map((p) => p.name)).toEqual(['Basic', 'Premium']);

      const archived = await new ListPlansUseCase(entitlementRepo as any).execute({ status: 'archived' });
      expect(archived.map((p) => p.name)).toEqual(['Legacy']);
    });
  });

  describe('CreatePlanUseCase', () => {
    it('nama plan yang sudah ada -> 409', async () => {
      const useCase = new CreatePlanUseCase(entitlementRepo as any);
      await useCase.execute({ name: 'Pro', price: 500000, billingCycle: 'monthly' });

      await expect(useCase.execute({ name: 'pro', price: 1, billingCycle: 'yearly' })).rejects.toMatchObject({ statusCode: 409 });
    });

    it('fitur tidak valid -> plan TIDAK ikut tersimpan setengah jadi', async () => {
      const useCase = new CreatePlanUseCase(entitlementRepo as any);

      await expect(
        useCase.execute({
          name: 'Setengah',
          price: 1000,
          billingCycle: 'monthly',
          features: [{ featureCode: 'tidak-ada', value: true }],
        })
      ).rejects.toMatchObject({ statusCode: 404 });

      await expect(
        useCase.execute({
          name: 'Setengah',
          price: 1000,
          billingCycle: 'monthly',
          features: [{ featureCode: 'analytics', value: 'yes' }],
        })
      ).rejects.toMatchObject({ statusCode: 400 });

      expect(await entitlementRepo.listPlans()).toHaveLength(0);
    });

    it('plan baru otomatis berstatus active', async () => {
      const plan = await new CreatePlanUseCase(entitlementRepo as any).execute({ name: 'Trial', price: 0, billingCycle: 'monthly' });
      expect(plan.status).toBe('active');
    });
  });

  describe('Plan non-aktif tidak bisa dipakai untuk tenant', () => {
    beforeEach(() => {
      seedPlan(store, { id: 'plan-active', name: 'Aktif', price: 100000, billingCycle: 'monthly' });
      seedPlan(store, { id: 'plan-inactive', name: 'Nonaktif', price: 100000, billingCycle: 'monthly', status: 'inactive' });
      seedPlan(store, { id: 'plan-archived', name: 'Arsip', price: 100000, billingCycle: 'monthly', status: 'archived' });
      store.tenants.set('tenant-a', {
        id: 'tenant-a',
        name: 'Tenant A',
        slug: 'tenant-a',
        logoUrl: null,
        description: null,
        status: 'ACTIVE',
        storageUsedMb: 0,
        createdAt: new Date(),
      });
    });

    it('registrasi tenant baru ke plan inactive/archived -> 409, ke plan active -> berhasil', async () => {
      const useCase = new CreateTenantWithAdminUseCase(
        new FakeTenantRepository(store) as any,
        new FakeUserRepository(store) as any,
        entitlementRepo as any
      );
      const base = { logoUrl: null, description: null, adminName: 'Admin', adminPassword: 'rahasia123' };

      await expect(
        useCase.execute({ ...base, name: 'B', slug: 'b', adminEmail: 'b@test.id', planId: 'plan-inactive' })
      ).rejects.toMatchObject({ statusCode: 409 });
      await expect(
        useCase.execute({ ...base, name: 'C', slug: 'c', adminEmail: 'c@test.id', planId: 'plan-archived' })
      ).rejects.toMatchObject({ statusCode: 409 });

      const ok = await useCase.execute({ ...base, name: 'D', slug: 'd', adminEmail: 'd@test.id', planId: 'plan-active' });
      expect(ok.tenant.slug).toBe('d');
    });

    it('membuat subscription ke plan archived -> 409', async () => {
      const useCase = new CreateSubscriptionUseCase(new FakeTenantRepository(store) as any, entitlementRepo as any);
      await expect(useCase.execute({ tenantId: 'tenant-a', planId: 'plan-archived' })).rejects.toMatchObject({ statusCode: 409 });
    });

    it('mengganti paket tenant ke plan inactive -> 409, subscription lama tidak berubah', async () => {
      seedSubscription(store, { tenantId: 'tenant-a', planId: 'plan-active', status: 'active' });

      const useCase = new UpdateSubscriptionPlanUseCase(entitlementRepo as any);
      await expect(useCase.execute('tenant-a', 'plan-inactive')).rejects.toMatchObject({ statusCode: 409 });

      expect((await entitlementRepo.findSubscriptionByTenantId('tenant-a'))?.planId).toBe('plan-active');
    });

    it('tenant yang sudah berlangganan plan lalu di-archive tetap mendapat fitur dari plan tersebut', async () => {
      seedPlanFeature(store, { planId: 'plan-archived', featureCode: 'max_student', value: '50' });
      seedSubscription(store, { tenantId: 'tenant-a', planId: 'plan-archived', status: 'active' });

      const service = new EntitlementService(entitlementRepo as any);
      expect(await service.getFeatureValue('tenant-a', 'max_student')).toBe(50);
    });
  });

  describe('Validasi input (DTO)', () => {
    it('billingCycle hanya monthly/yearly dan dinormalisasi ke huruf kecil', () => {
      const parsed = createPlanSchema.parse({ name: 'Pro', price: 1000, billingCycle: '  Yearly ' });
      expect(parsed.billingCycle).toBe('yearly');

      expect(createPlanSchema.safeParse({ name: 'Pro', price: 1000, billingCycle: 'annual' }).success).toBe(false);
      expect(createPlanSchema.safeParse({ name: 'Pro', price: 1000, billingCycle: 'weekly' }).success).toBe(false);
    });

    it('price negatif ditolak', () => {
      expect(createPlanSchema.safeParse({ name: 'Pro', price: -1, billingCycle: 'monthly' }).success).toBe(false);
    });

    it('update plan wajib punya minimal satu field', () => {
      expect(updatePlanSchema.safeParse({}).success).toBe(false);
      expect(updatePlanSchema.safeParse({ price: 0 }).success).toBe(true);
      expect(updatePlanSchema.safeParse({ description: null }).success).toBe(true);
    });

    it('status plan hanya active, inactive, atau archived', () => {
      expect(updatePlanStatusSchema.safeParse({ status: 'archived' }).success).toBe(true);
      expect(updatePlanStatusSchema.safeParse({ status: 'deleted' }).success).toBe(false);
    });
  });
});
