import { randomUUID } from 'crypto';
import type { Tenant, TenantStatus, CreateTenantInput } from '@/domain/tenants';
import type { CreateAdminUserInput, User } from '@/domain/users';

export interface FakeUserRecord extends User {
  passwordHash: string;
}

export interface FakeStore {
  tenants: Map<string, Tenant>;
  usersByEmail: Map<string, FakeUserRecord>;
}

export function createFakeStore(): FakeStore {
  return {
    tenants: new Map(),
    usersByEmail: new Map(),
  };
}

export class FakeTenantRepository {
  constructor(private store: FakeStore) {}

  async findBySlug(slug: string): Promise<Tenant | null> {
    return [...this.store.tenants.values()].find((t) => t.slug === slug) ?? null;
  }

  async findById(id: string): Promise<Tenant | null> {
    return this.store.tenants.get(id) ?? null;
  }

  async updateStatus(id: string, status: TenantStatus): Promise<Tenant> {
    const tenant = this.store.tenants.get(id);
    if (!tenant) {
      throw new Error('Tenant tidak ditemukan setelah proses update status');
    }
    const updated: Tenant = { ...tenant, status };
    this.store.tenants.set(id, updated);
    return updated;
  }

  async createWithAdmin(
    tenantData: CreateTenantInput,
    adminData: CreateAdminUserInput
  ): Promise<{ tenant: Tenant; admin: User }> {
    const tenantId = randomUUID();
    const adminId = randomUUID();

    const tenant: Tenant = {
      id: tenantId,
      name: tenantData.name,
      slug: tenantData.slug,
      logoUrl: tenantData.logoUrl ?? null,
      description: tenantData.description ?? null,
      status: 'ACTIVE',
      createdAt: new Date(),
    };

    const admin: FakeUserRecord = {
      id: adminId,
      tenantId,
      name: adminData.name,
      email: adminData.email,
      passwordHash: adminData.passwordHash,
      role: 'tenant_admin',
      createdAt: new Date(),
    };

    this.store.tenants.set(tenantId, tenant);
    this.store.usersByEmail.set(admin.email, admin);

    return { tenant, admin };
  }
}

export class FakeUserRepository {
  constructor(private store: FakeStore) {}

  async findByEmail(email: string): Promise<FakeUserRecord | null> {
    return this.store.usersByEmail.get(email) ?? null;
  }
}
