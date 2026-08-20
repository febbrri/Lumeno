/**
 * Fake in-memory repositories buat unit test.
 *
 * Kenapa gak pake MySQL beneran? Karena use case cuma bergantung ke
 * "bentuk" (method signature) repository, bukan ke implementasi MySQL-nya
 * secara langsung (constructor-nya nerima repository dari luar / dependency
 * injection). Jadi buat ngetes ATURAN BISNIS-nya (bukan query SQL-nya),
 * kita bisa ganti repository asli dengan versi in-memory ini - lebih cepat,
 * gak butuh setup database, dan hasilnya konsisten tiap dijalanin.
 *
 * Repository asli (TenantRepository.ts, DashboardRepository.ts, dst) tetap
 * harus dicoba manual/lewat db:push ke database beneran buat mastiin query
 * SQL-nya sendiri jalan - file ini cuma nge-cover logic di use case layer.
 */
import { randomUUID } from 'crypto';
import type {
  Tenant,
  TenantStatus,
  CreateTenantInput,
  TenantListItem,
  UpdateTenantInput,
} from '@/domain/tenants';
import type { CreateAdminUserInput, User } from '@/domain/users';
import type { DashboardStats } from '@/domain/dashboard';

export interface FakeUserRecord extends User {
  passwordHash: string;
}

export interface FakePlanRecord {
  id: string;
  name: string;
  price: number;
  billingCycle: string;
}

export interface FakeSubscriptionRecord {
  tenantId: string;
  planId: string;
  status: string;
}

export interface FakeStore {
  tenants: Map<string, Tenant>;
  usersByEmail: Map<string, FakeUserRecord>;
  plansById: Map<string, FakePlanRecord>;
  subscriptionsByTenantId: Map<string, FakeSubscriptionRecord>;
}

// Setiap test manggil ini buat dapet store yang KOSONG & FRESH -
// biar satu test gak kebawa data dari test lain (no shared state antar test).
export function createFakeStore(): FakeStore {
  return {
    tenants: new Map(),
    usersByEmail: new Map(),
    plansById: new Map(),
    subscriptionsByTenantId: new Map(),
  };
}

// Helper cuma buat nyiapin data plan/subscription di test - bukan lewat use
// case (belum ada use case buat bikin plan/subscription, itu di luar scope
// hari ini), jadi test yang nge-set langsung ke store.
export function seedPlan(store: FakeStore, plan: FakePlanRecord) {
  store.plansById.set(plan.id, plan);
}

export function seedSubscription(store: FakeStore, sub: FakeSubscriptionRecord) {
  store.subscriptionsByTenantId.set(sub.tenantId, sub);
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

  async updateInfo(id: string, data: UpdateTenantInput): Promise<Tenant> {
    const tenant = this.store.tenants.get(id);
    if (!tenant) {
      throw new Error('Tenant tidak ditemukan setelah proses update info');
    }
    const updated: Tenant = {
      ...tenant,
      name: data.name !== undefined ? data.name : tenant.name,
      logoUrl: data.logoUrl !== undefined ? data.logoUrl : tenant.logoUrl,
      description: data.description !== undefined ? data.description : tenant.description,
    };
    this.store.tenants.set(id, updated);
    return updated;
  }

  async listWithPlan(params: {
    page: number;
    limit: number;
    search?: string | undefined;
    status?: TenantStatus | undefined;
  }): Promise<{ items: TenantListItem[]; totalItems: number }> {
    let all = [...this.store.tenants.values()];

    if (params.search) {
      const needle = params.search.toLowerCase();
      all = all.filter(
        (t) => t.name.toLowerCase().includes(needle) || t.slug.toLowerCase().includes(needle)
      );
    }
    if (params.status) {
      all = all.filter((t) => t.status === params.status);
    }

    const totalItems = all.length;
    const start = (params.page - 1) * params.limit;
    const pageItems = all.slice(start, start + params.limit);

    const items: TenantListItem[] = pageItems.map((t) => {
      const sub = this.store.subscriptionsByTenantId.get(t.id);
      const plan = sub ? this.store.plansById.get(sub.planId) : undefined;
      return {
        id: t.id,
        name: t.name,
        slug: t.slug,
        logoUrl: t.logoUrl,
        status: t.status,
        createdAt: t.createdAt,
        planName: plan ? plan.name : null,
      };
    });

    return { items, totalItems };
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

export class FakeDashboardRepository {
  constructor(private store: FakeStore) {}

  async getStats(): Promise<DashboardStats> {
    const tenants = [...this.store.tenants.values()];
    const activeTenants = tenants.filter((t) => t.status === 'ACTIVE').length;
    const suspendedTenants = tenants.filter((t) => t.status === 'SUSPENDED').length;
    const totalUsers = this.store.usersByEmail.size;

    let mrr = 0;
    for (const sub of this.store.subscriptionsByTenantId.values()) {
      if (sub.status !== 'active') continue;
      const plan = this.store.plansById.get(sub.planId);
      if (!plan) continue;
      mrr += plan.billingCycle.toLowerCase() === 'yearly' ? plan.price / 12 : plan.price;
    }

    return {
      totalTenants: activeTenants + suspendedTenants,
      activeTenants,
      suspendedTenants,
      totalUsers,
      mrr: Math.round(mrr * 100) / 100,
    };
  }
}
