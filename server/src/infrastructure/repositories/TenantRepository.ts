import { eq, and, or, like, sql, asc, desc } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { tenants, users, subscriptions, plans } from '@/src/infrastructure/db/schema';
import type {
  Tenant,
  CreateTenantInput,
  TenantStatus,
  TenantListItem,
  ListTenantsParams,
  UpdateTenantInput,
} from '@/domain/tenants';
import type { CreateAdminUserInput, User } from '@/domain/users';
import type { SubscriptionStatus } from '@/domain/entitlements';
import type { ActiveSubscriptionBilling, PlanSnapshot } from '@/domain/billing';

type TenantRow = typeof tenants.$inferSelect;

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan TenantRepository.');
  }
  return db;
}

function toTenant(row: TenantRow): Tenant {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    logoUrl: row.logoUrl,
    description: row.description,
    status: row.status as TenantStatus,
    storageUsedMb: row.storageUsedMb,
    createdAt: row.createdAt,
  };
}

export class TenantRepository {
  async findBySlug(slug: string): Promise<Tenant | null> {
    const database = assertDb();

    const result = await database.select().from(tenants).where(eq(tenants.slug, slug)).limit(1);
    const row = result[0];

    return row ? toTenant(row) : null;
  }

  async findById(id: string): Promise<Tenant | null> {
    const database = assertDb();

    const result = await database.select().from(tenants).where(eq(tenants.id, id)).limit(1);
    const row = result[0];

    return row ? toTenant(row) : null;
  }

  async updateStatus(id: string, status: TenantStatus): Promise<Tenant> {
    const database = assertDb();

    await database.update(tenants).set({ status }).where(eq(tenants.id, id));

    const updated = await this.findById(id);
    if (!updated) {
      throw new Error('Tenant tidak ditemukan setelah proses update status');
    }

    return updated;
  }

  async updateInfo(id: string, data: UpdateTenantInput): Promise<Tenant> {
    const database = assertDb();

    const patch: Partial<Pick<TenantRow, 'name' | 'logoUrl' | 'description'>> = {};
    if (data.name !== undefined) patch.name = data.name;
    if (data.logoUrl !== undefined) patch.logoUrl = data.logoUrl;
    if (data.description !== undefined) patch.description = data.description;

    if (Object.keys(patch).length > 0) {
      await database.update(tenants).set(patch).where(eq(tenants.id, id));
    }

    const updated = await this.findById(id);
    if (!updated) {
      throw new Error('Tenant tidak ditemukan setelah proses update info');
    }

    return updated;
  }

  async listWithPlan(
    params: ListTenantsParams
  ): Promise<{ items: TenantListItem[]; totalItems: number }> {
    const database = assertDb();

    const conditions = [];
    if (params.search) {
      conditions.push(
        or(like(tenants.name, `%${params.search}%`), like(tenants.slug, `%${params.search}%`))
      );
    }
    if (params.status) {
      conditions.push(eq(tenants.status, params.status));
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const sortOrder = params.sort === 'name_asc' ? [asc(tenants.name), asc(tenants.id)]
      : params.sort === 'name_desc' ? [desc(tenants.name), desc(tenants.id)]
      : params.sort === 'created_asc' ? [asc(tenants.createdAt), asc(tenants.id)]
      : [desc(tenants.createdAt), desc(tenants.id)];

    const offset = (params.page - 1) * params.limit;

    const rows = await database
      .select({
        id: tenants.id,
        name: tenants.name,
        slug: tenants.slug,
        logoUrl: tenants.logoUrl,
        status: tenants.status,
        createdAt: tenants.createdAt,
        planName: plans.name,
      })
      .from(tenants)
      .leftJoin(subscriptions, eq(subscriptions.tenantId, tenants.id))
      .leftJoin(plans, eq(plans.id, subscriptions.planId))
      .where(whereClause)
      .orderBy(...sortOrder)
      .limit(params.limit)
      .offset(offset);

    const totalResult = await database
      .select({ count: sql<number>`count(*)` })
      .from(tenants)
      .where(whereClause);

    const totalItems = Number(totalResult[0]?.count ?? 0);

    return {
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        logoUrl: row.logoUrl,
        status: row.status as TenantStatus,
        createdAt: row.createdAt,
        planName: row.planName ?? null,
      })),
      totalItems,
    };
  }
  
  async findActiveSubscriptionWithPlan(tenantId: string): Promise<ActiveSubscriptionBilling | null> {
    const database = assertDb();

    const rows = await database
      .select({
        subscriptionId: subscriptions.id,
        planPrice: plans.price,
        priceSnapshot: subscriptions.priceSnapshot,
      })
      .from(subscriptions)
      .innerJoin(plans, eq(plans.id, subscriptions.planId))
      .where(and(eq(subscriptions.tenantId, tenantId), eq(subscriptions.status, 'active')))
      .limit(1);

    const row = rows[0];
    if (!row) return null;

    return {
      subscriptionId: row.subscriptionId,
      planPrice: Number(row.planPrice),
      priceSnapshot: row.priceSnapshot !== null ? Number(row.priceSnapshot) : null,
    };
  }

  async incrementStorageUsage(tenantId: string, additionalMb: number): Promise<Tenant> {
    const database = assertDb();

    await database
      .update(tenants)
      .set({ storageUsedMb: sql`${tenants.storageUsedMb} + ${additionalMb}` })
      .where(eq(tenants.id, tenantId));

    const updated = await this.findById(tenantId);
    if (!updated) {
      throw new Error('Tenant tidak ditemukan setelah update storage usage');
    }

    return updated;
  }

  async createWithAdmin(
    tenantData: CreateTenantInput,
    adminData: CreateAdminUserInput,
    subscriptionData: {
      planId: string;
      status: SubscriptionStatus;
      startDate: Date;
      endDate: Date;
    } & PlanSnapshot
  ): Promise<{ tenant: Tenant; admin: User }> {
    const database = assertDb();

    const tenantId = randomUUID();
    const adminId = randomUUID();

    await database.transaction(async (tx) => {
      await tx.insert(tenants).values({
        id: tenantId,
        name: tenantData.name,
        slug: tenantData.slug,
        logoUrl: tenantData.logoUrl ?? null,
        description: tenantData.description ?? null,
      });

      await tx.insert(users).values({
        id: adminId,
        tenantId,
        name: adminData.name,
        email: adminData.email,
        passwordHash: adminData.passwordHash,
        role: 'tenant_admin',
      });

      await tx.insert(subscriptions).values({
        id: randomUUID(),
        tenantId,
        planId: subscriptionData.planId,
        status: subscriptionData.status,
        priceSnapshot: subscriptionData.priceSnapshot.toFixed(2),
        billingCycleSnapshot: subscriptionData.billingCycleSnapshot,
        startDate: subscriptionData.startDate,
        endDate: subscriptionData.endDate,
      });
    });

    const tenant = await this.findById(tenantId);
    if (!tenant) {
      throw new Error('Gagal mengambil data tenant setelah transaction commit');
    }

    return {
      tenant,
      admin: {
        id: adminId,
        tenantId,
        name: adminData.name,
        email: adminData.email,
        role: 'tenant_admin',
        status: 'active',
        createdAt: null,
      },
    };
  }
}
