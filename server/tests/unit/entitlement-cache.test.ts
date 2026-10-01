import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { Redis } from 'ioredis';
import { EntitlementService } from '@/application/services/EntitlementService';
import { EntitlementCache } from '@/infrastructure/redis/entitlementCache';
import {
  createFakeStore,
  FakeEntitlementRepository,
  seedFeature,
  seedPlan,
  seedPlanFeature,
  seedSubscription,
  seedOverride,
  type FakeStore,
} from '../helpers/fakeRepositories';

/** Redis palsu: cukup command yang dipakai EntitlementCache (get, mget, set EX, incr, multi.incr.expire.exec). */
class FakeRedis {
  data = new Map<string, string>();
  down = false;
  gets = 0;

  private guard() {
    if (this.down) throw new Error('redis down');
  }
  async get(key: string) { this.guard(); this.gets++; return this.data.get(key) ?? null; }
  async mget(...keys: string[]) { this.guard(); return keys.map((k) => this.data.get(k) ?? null); }
  async set(key: string, value: string) { this.guard(); this.data.set(key, value); return 'OK'; }
  async incr(key: string) { this.guard(); const n = Number(this.data.get(key) ?? 0) + 1; this.data.set(key, String(n)); return n; }
  multi() {
    const ops: string[] = [];
    const chain = {
      incr: (key: string) => { ops.push(key); return chain; },
      expire: () => chain,
      exec: async () => { this.guard(); return Promise.all(ops.map(async (k) => [null, await this.incr(k)] as [null, number])); },
    };
    return chain;
  }
}
const asRedis = (fake: FakeRedis) => fake as unknown as Redis;

describe('EntitlementService + EntitlementCache', () => {
  let store: FakeStore;
  let repo: FakeEntitlementRepository;
  let fake: FakeRedis;
  let cache: EntitlementCache;
  let service: EntitlementService;
  let dbReads: ReturnType<typeof vi.spyOn>;

  const planId = 'plan-pro';

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    store = createFakeStore();
    repo = new FakeEntitlementRepository(store);
    fake = new FakeRedis();
    cache = new EntitlementCache(asRedis(fake));
    service = new EntitlementService(repo as any, cache);

    seedFeature(store, { code: 'analytics', name: 'Analytics', type: 'boolean' });
    seedFeature(store, { code: 'max_student', name: 'Max Student', type: 'quantity' });
    seedPlan(store, { id: planId, name: 'Pro', price: 500000, billingCycle: 'monthly' });
    seedPlanFeature(store, { planId, featureCode: 'max_student', value: '500' });
    seedPlanFeature(store, { planId, featureCode: 'analytics', value: 'false' });
    seedSubscription(store, { id: 'sub-a', tenantId: 'tenant-a', planId, status: 'active' });
    seedSubscription(store, { id: 'sub-b', tenantId: 'tenant-b', planId, status: 'active' });

    dbReads = vi.spyOn(repo, 'findSubscriptionByTenantId');
  });

  it('panggilan pertama ke DB, berikutnya dari cache (hasil identik, 0 query tambahan)', async () => {
    const first = await service.check('tenant-a', 'max_student');
    const second = await service.check('tenant-a', 'max_student');
    const third = await service.getFeatureValue('tenant-a', 'max_student');

    expect(dbReads).toHaveBeenCalledTimes(1);
    expect(second).toEqual(first);
    expect(third).toBe(500);
  });

  it('semua tipe value selamat dari serialisasi JSON (boolean false, quantity, override)', async () => {
    seedOverride(store, { subscriptionId: 'sub-a', featureCode: 'analytics', value: 'true' });

    for (let i = 0; i < 2; i++) {
      expect(await service.check('tenant-a', 'analytics')).toMatchObject({ hasFeature: true, value: true, source: 'override' });
      expect(await service.check('tenant-b', 'analytics')).toMatchObject({ hasFeature: false, value: false, source: 'plan' });
      expect(await service.check('tenant-b', 'max_student')).toMatchObject({ hasFeature: true, value: 500, source: 'plan' });
    }
  });

  it('cache dipisah per tenant dan per feature', async () => {
    seedOverride(store, { subscriptionId: 'sub-a', featureCode: 'max_student', value: '1000' });

    expect(await service.getFeatureValue('tenant-a', 'max_student')).toBe(1000);
    expect(await service.getFeatureValue('tenant-b', 'max_student')).toBe(500);
    expect(await service.getFeatureValue('tenant-a', 'analytics')).toBe(false);
  });

  it('invalidateTenant -> tenant itu baca ulang dari DB, tenant lain tetap dari cache', async () => {
    await service.check('tenant-a', 'max_student');
    await service.check('tenant-b', 'max_student');
    dbReads.mockClear();

    seedOverride(store, { subscriptionId: 'sub-a', featureCode: 'max_student', value: '1000' });
    await cache.invalidateTenant('tenant-a');

    expect(await service.getFeatureValue('tenant-a', 'max_student')).toBe(1000);
    expect(await service.getFeatureValue('tenant-b', 'max_student')).toBe(500);
    expect(dbReads).toHaveBeenCalledTimes(1);
  });

  it('invalidateAll (perubahan level plan) -> SEMUA tenant baca ulang', async () => {
    await service.check('tenant-a', 'max_student');
    await service.check('tenant-b', 'max_student');

    seedPlanFeature(store, { planId, featureCode: 'max_student', value: '50' });
    await cache.invalidateAll();

    expect(await service.getFeatureValue('tenant-a', 'max_student')).toBe(50);
    expect(await service.getFeatureValue('tenant-b', 'max_student')).toBe(50);
  });

  it('RACE: data berubah SETELAH DB dibaca tapi SEBELUM hasil disimpan -> hasil basi gak pernah dilayani', async () => {
    // Pembaca A: lookup (miss) -> baca DB (lihat 500) ...
    const lookup = await cache.lookup('tenant-a', 'max_student');
    expect(lookup.hit).toBeNull();
    const staleResult = { featureCode: 'max_student', hasFeature: true, value: 500, source: 'plan' as const };

    // ... di tengah jalan admin menurunkan limit jadi 50 dan cache di-invalidate ...
    seedPlanFeature(store, { planId, featureCode: 'max_student', value: '50' });
    await cache.invalidateAll();

    // ... baru pembaca A menyimpan hasil lamanya.
    await cache.store(lookup.slot, staleResult);

    expect(await service.getFeatureValue('tenant-a', 'max_student')).toBe(50);
  });

  it('feature gak dikenal -> tetap 404 dan TIDAK di-cache', async () => {
    await expect(service.check('tenant-a', 'gak_ada')).rejects.toMatchObject({ statusCode: 404 });
    seedFeature(store, { code: 'gak_ada', name: 'Baru', type: 'boolean' });
    seedPlanFeature(store, { planId, featureCode: 'gak_ada', value: 'true' });
    expect(await service.hasFeature('tenant-a', 'gak_ada')).toBe(true);
  });

  it('tenant tanpa subscription -> hasil "none" ikut di-cache, dan hilang setelah invalidasi', async () => {
    expect(await service.check('tenant-x', 'max_student')).toMatchObject({ hasFeature: false, source: 'none' });
    dbReads.mockClear();
    await service.check('tenant-x', 'max_student');
    expect(dbReads).not.toHaveBeenCalled();

    seedSubscription(store, { id: 'sub-x', tenantId: 'tenant-x', planId, status: 'active' });
    await cache.invalidateTenant('tenant-x');
    expect(await service.getFeatureValue('tenant-x', 'max_student')).toBe(500);
  });

  it('isi cache rusak -> dianggap miss dan ditimpa hasil dari DB', async () => {
    await service.check('tenant-a', 'max_student');
    for (const key of fake.data.keys()) {
      if (key.startsWith('ent:0:0:')) fake.data.set(key, '{bukan json');
    }
    expect(await service.getFeatureValue('tenant-a', 'max_student')).toBe(500);
  });

  it('Redis mati -> semua tetap jalan dari DB, invalidasi gak throw', async () => {
    fake.down = true;
    expect(await service.getFeatureValue('tenant-a', 'max_student')).toBe(500);
    expect(await service.getFeatureValue('tenant-a', 'max_student')).toBe(500);
    expect(dbReads).toHaveBeenCalledTimes(2);
    await expect(cache.invalidateTenant('tenant-a')).resolves.toBeUndefined();
    await expect(cache.invalidateAll()).resolves.toBeUndefined();
  });

  it('tanpa Redis (client null) -> selalu DB', async () => {
    const noRedis = new EntitlementService(repo as any, new EntitlementCache(null));
    await noRedis.check('tenant-a', 'max_student');
    await noRedis.check('tenant-a', 'max_student');
    expect(dbReads).toHaveBeenCalledTimes(2);
  });

  it('checkQuota memakai limit dari cache tapi keputusan tetap mengikuti angka pemakaian yang dikirim', async () => {
    expect(await service.checkQuota('tenant-a', 'max_student', 500)).toMatchObject({ allowed: true, limit: 500 });
    expect(await service.checkQuota('tenant-a', 'max_student', 501)).toMatchObject({ allowed: false, limit: 500 });
    expect(dbReads).toHaveBeenCalledTimes(1);
  });
});
