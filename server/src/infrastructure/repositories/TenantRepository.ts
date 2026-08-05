import { eq } from 'drizzle-orm';
import { db } from '@/src/infrastructure/db/index';
import { tenants } from '@/src/infrastructure/db/schema';
import type { Tenant, CreateTenantInput } from '@/domain/tenants';

export class TenantRepository {
  
  async findBySlug(slug: string): Promise<Tenant | null> {
    const result = await db
      .select()
      .from(tenants)
      .where(eq(tenants.slug, slug))
      .limit(1);

    const tenantRecord = result[0];

    if (!tenantRecord) {
      return null;
    }

    return {
      id: tenantRecord.id,
      name: tenantRecord.name,
      slug: tenantRecord.slug,
      createdAt: tenantRecord.createdAt
    };
  }

  async create(data: CreateTenantInput): Promise<Tenant> {
    await db.insert(tenants).values({
      name: data.name,
      slug: data.slug,
    });
    
    const newTenant = await this.findBySlug(data.slug);
    
    if (!newTenant) {
      throw new Error("Gagal mengambil data tenant setelah proses insert");
    }

    return newTenant;
  }
}