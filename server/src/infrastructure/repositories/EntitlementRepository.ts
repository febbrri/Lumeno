import { eq, and } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import {
  features,
  plans,
  planFeatures,
  subscriptions,
  subscriptionOverrides,
} from '@/src/infrastructure/db/schema';
import { parseFeatureValue } from '@/domain/entitlements';
import { entitlementCache } from '@/infrastructure/redis/entitlementCache';
import type { EntitlementCacheInvalidator } from '@/infrastructure/redis/entitlementCache';
import type { PlanSnapshot } from '@/domain/billing';
import type {
  Feature,
  FeatureType,
  CreateFeatureInput,
  Plan,
  CreatePlanInput,
  PlanFeatureItem,
  Subscription,
  SubscriptionStatus,
  SubscriptionOverrideItem,
} from '@/domain/entitlements';

type FeatureRow = typeof features.$inferSelect;
type PlanRow = typeof plans.$inferSelect;
type SubscriptionRow = typeof subscriptions.$inferSelect;

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan EntitlementRepository.');
  }
  return db;
}

function toFeature(row: FeatureRow): Feature {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    type: row.type as FeatureType,
  };
}

function toPlan(row: PlanRow): Plan {
  return {
    id: row.id,
    name: row.name,
    price: Number(row.price),
    billingCycle: row.billingCycle,
    description: row.description,
    createdAt: row.createdAt,
  };
}

function toSubscription(row: SubscriptionRow): Subscription {
  return {
    id: row.id,
    tenantId: row.tenantId,
    planId: row.planId,
    status: row.status as SubscriptionStatus,
    priceSnapshot:
      row.priceSnapshot !== null && row.priceSnapshot !== undefined
        ? Number(row.priceSnapshot)
        : null,
    billingCycleSnapshot: row.billingCycleSnapshot ?? null,
    startDate: row.startDate,
    endDate: row.endDate,
    createdAt: row.createdAt,
  };
}

export class EntitlementRepository {
  /**
   * Semua penulisan yang mempengaruhi EntitlementService.check() lewat repository ini, jadi invalidasi cache
   * ditaruh di sini (bukan di tiap use case) supaya gak ada jalur tulis yang kelewat.
   */
  constructor(private cache: EntitlementCacheInvalidator = entitlementCache) {}

  async createFeature(input: CreateFeatureInput): Promise<Feature> {
    const database = assertDb();
    const id = randomUUID();

    await database.insert(features).values({
      id,
      code: input.code,
      name: input.name,
      description: input.description ?? null,
      type: input.type,
    });

    const created = await this.findFeatureById(id);
    if (!created) {
      throw new Error('Gagal mengambil data feature setelah dibuat');
    }
    return created;
  }

  async findFeatureByCode(code: string): Promise<Feature | null> {
    const database = assertDb();
    const rows = await database.select().from(features).where(eq(features.code, code)).limit(1);
    const row = rows[0];
    return row ? toFeature(row) : null;
  }

  async findFeatureById(id: string): Promise<Feature | null> {
    const database = assertDb();
    const rows = await database.select().from(features).where(eq(features.id, id)).limit(1);
    const row = rows[0];
    return row ? toFeature(row) : null;
  }

  async listFeatures(): Promise<Feature[]> {
    const database = assertDb();
    const rows = await database.select().from(features);
    return rows.map(toFeature);
  }

  

  async createPlan(input: CreatePlanInput): Promise<Plan> {
    const database = assertDb();
    const id = randomUUID();

    await database.insert(plans).values({
      id,
      name: input.name,
      price: input.price.toFixed(2),
      billingCycle: input.billingCycle,
      description: input.description ?? null,
    });

    const created = await this.findPlanById(id);
    if (!created) {
      throw new Error('Gagal mengambil data plan setelah dibuat');
    }
    return created;
  }

  async findPlanById(id: string): Promise<Plan | null> {
    const database = assertDb();
    const rows = await database.select().from(plans).where(eq(plans.id, id)).limit(1);
    const row = rows[0];
    return row ? toPlan(row) : null;
  }

  async listPlans(): Promise<Plan[]> {
    const database = assertDb();
    const rows = await database.select().from(plans);
    return rows.map(toPlan);
  }

  

  async setPlanFeature(planId: string, featureId: string, value: string): Promise<void> {
    const database = assertDb();
    await database
      .insert(planFeatures)
      .values({ planId, featureId, value })
      .onDuplicateKeyUpdate({ set: { value } });

    await this.cache.invalidateAll();
  }

  async removePlanFeature(planId: string, featureId: string): Promise<void> {
    const database = assertDb();
    await database
      .delete(planFeatures)
      .where(and(eq(planFeatures.planId, planId), eq(planFeatures.featureId, featureId)));

    await this.cache.invalidateAll();
  }

  async getPlanFeatureValue(planId: string, featureId: string): Promise<string | null> {
    const database = assertDb();
    const rows = await database
      .select({ value: planFeatures.value })
      .from(planFeatures)
      .where(and(eq(planFeatures.planId, planId), eq(planFeatures.featureId, featureId)))
      .limit(1);
    return rows[0]?.value ?? null;
  }

  async listPlanFeatures(planId: string): Promise<PlanFeatureItem[]> {
    const database = assertDb();
    const rows = await database
      .select({
        featureId: features.id,
        featureCode: features.code,
        featureName: features.name,
        featureType: features.type,
        value: planFeatures.value,
      })
      .from(planFeatures)
      .innerJoin(features, eq(features.id, planFeatures.featureId))
      .where(eq(planFeatures.planId, planId));

    return rows.map((row) => ({
      featureId: row.featureId,
      featureCode: row.featureCode,
      featureName: row.featureName,
      featureType: row.featureType as FeatureType,
      value: parseFeatureValue(row.featureType as FeatureType, row.value),
    }));
  }

  

  async createSubscription(data: {
    tenantId: string;
    planId: string;
    status: SubscriptionStatus;
    priceSnapshot: number | string;
    billingCycleSnapshot: string;
    startDate: Date;
    endDate: Date;
  }): Promise<Subscription> {
    const database = assertDb();
    const id = randomUUID();

    await database.insert(subscriptions).values({
      id,
      tenantId: data.tenantId,
      planId: data.planId,
      status: data.status,
      priceSnapshot: String(data.priceSnapshot),
      billingCycleSnapshot: data.billingCycleSnapshot,
      startDate: data.startDate,
      endDate: data.endDate,
    });

    await this.cache.invalidateTenant(data.tenantId);

    const created = await this.findSubscriptionByTenantId(data.tenantId);
    if (!created) {
      throw new Error('Gagal mengambil data subscription setelah dibuat');
    }
    return created;
  }

  async findSubscriptionByTenantId(tenantId: string): Promise<Subscription | null> {
    const database = assertDb();
    const rows = await database.select().from(subscriptions).where(eq(subscriptions.tenantId, tenantId)).limit(1);
    const row = rows[0];
    return row ? toSubscription(row) : null;
  }

  async findSubscriptionById(id: string): Promise<Subscription | null> {
    const database = assertDb();
    const rows = await database.select().from(subscriptions).where(eq(subscriptions.id, id)).limit(1);
    const row = rows[0];
    return row ? toSubscription(row) : null;
  }

  async updateSubscriptionPlan(tenantId: string, planId: string, snapshot: PlanSnapshot): Promise<Subscription> {
    const database = assertDb();
    await database
      .update(subscriptions)
      .set({
        planId,
        priceSnapshot: snapshot.priceSnapshot.toFixed(2),
        billingCycleSnapshot: snapshot.billingCycleSnapshot,
      })
      .where(eq(subscriptions.tenantId, tenantId));

    await this.cache.invalidateTenant(tenantId);

    const updated = await this.findSubscriptionByTenantId(tenantId);
    if (!updated) {
      throw new Error('Subscription tidak ditemukan setelah proses update plan');
    }
    return updated;
  }

  async updateSubscriptionStatus(tenantId: string, status: SubscriptionStatus): Promise<Subscription> {
    const database = assertDb();
    await database.update(subscriptions).set({ status }).where(eq(subscriptions.tenantId, tenantId));

    await this.cache.invalidateTenant(tenantId);

    const updated = await this.findSubscriptionByTenantId(tenantId);
    if (!updated) {
      throw new Error('Subscription tidak ditemukan setelah proses update status');
    }
    return updated;
  }

  

  async setOverride(subscriptionId: string, featureId: string, value: string): Promise<void> {
    const database = assertDb();
    const id = randomUUID();

    await database
      .insert(subscriptionOverrides)
      .values({ id, subscriptionId, featureId, value })
      .onDuplicateKeyUpdate({ set: { value } });

    await this.invalidateBySubscriptionId(subscriptionId);
  }

  async removeOverride(subscriptionId: string, featureId: string): Promise<void> {
    const database = assertDb();
    await database
      .delete(subscriptionOverrides)
      .where(and(eq(subscriptionOverrides.subscriptionId, subscriptionId), eq(subscriptionOverrides.featureId, featureId)));

    await this.invalidateBySubscriptionId(subscriptionId);
  }

  /** Cache dikunci per tenant, sedangkan override menunjuk subscription, jadi cari dulu tenant-nya. */
  private async invalidateBySubscriptionId(subscriptionId: string): Promise<void> {
    const subscription = await this.findSubscriptionById(subscriptionId);
    if (subscription) {
      await this.cache.invalidateTenant(subscription.tenantId);
    }
  }

  async findOverrideValue(subscriptionId: string, featureId: string): Promise<string | null> {
    const database = assertDb();
    const rows = await database
      .select({ value: subscriptionOverrides.value })
      .from(subscriptionOverrides)
      .where(and(eq(subscriptionOverrides.subscriptionId, subscriptionId), eq(subscriptionOverrides.featureId, featureId)))
      .limit(1);
    return rows[0]?.value ?? null;
  }

  async listOverrides(subscriptionId: string): Promise<SubscriptionOverrideItem[]> {
    const database = assertDb();
    const rows = await database
      .select({
        featureId: features.id,
        featureCode: features.code,
        featureName: features.name,
        featureType: features.type,
        value: subscriptionOverrides.value,
      })
      .from(subscriptionOverrides)
      .innerJoin(features, eq(features.id, subscriptionOverrides.featureId))
      .where(eq(subscriptionOverrides.subscriptionId, subscriptionId));

    return rows.map((row) => ({
      featureId: row.featureId,
      featureCode: row.featureCode,
      featureName: row.featureName,
      featureType: row.featureType as FeatureType,
      value: parseFeatureValue(row.featureType as FeatureType, row.value),
    }));
  }
}
