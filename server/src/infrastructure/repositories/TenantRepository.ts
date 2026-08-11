import { eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { tenants, users } from '@/src/infrastructure/db/schema';
import type { Tenant, CreateTenantInput, TenantStatus } from '@/domain/tenants';
import type { CreateAdminUserInput, User } from '@/domain/users';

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

  async createWithAdmin(
    tenantData: CreateTenantInput,
    adminData: CreateAdminUserInput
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
        createdAt: null,
      },
    };
  }
}
