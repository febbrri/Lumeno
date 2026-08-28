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
import type { PasswordResetOtp } from '@/domain/passwordReset';
import type { Invoice, InvoiceStatus } from '@/domain/invoices';
import type { SendEmailInput } from '@/infrastructure/email/EmailService';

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
  id: string;
  tenantId: string;
  planId: string;
  status: string;
}

export interface FakeStore {
  tenants: Map<string, Tenant>;
  usersByEmail: Map<string, FakeUserRecord>;
  plansById: Map<string, FakePlanRecord>;
  subscriptionsByTenantId: Map<string, FakeSubscriptionRecord>;
  passwordResetTokens: Map<string, PasswordResetOtp>;
  invoices: Map<string, Invoice>;
}

export function createFakeStore(): FakeStore {
  return {
    tenants: new Map(),
    usersByEmail: new Map(),
    plansById: new Map(),
    subscriptionsByTenantId: new Map(),
    passwordResetTokens: new Map(),
    invoices: new Map(),
  };
}

export function seedPlan(store: FakeStore, plan: FakePlanRecord) {
  store.plansById.set(plan.id, plan);
}

export function seedSubscription(store: FakeStore, sub: Omit<FakeSubscriptionRecord, 'id'> & { id?: string }) {
  store.subscriptionsByTenantId.set(sub.tenantId, { id: sub.id ?? randomUUID(), ...sub });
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

  async findActiveSubscriptionWithPlan(
    tenantId: string
  ): Promise<{ subscriptionId: string; planPrice: number } | null> {
    const sub = this.store.subscriptionsByTenantId.get(tenantId);
    if (!sub || sub.status !== 'active') return null;

    const plan = this.store.plansById.get(sub.planId);
    if (!plan) return null;

    return { subscriptionId: sub.id, planPrice: plan.price };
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

  async findById(id: string): Promise<FakeUserRecord | null> {
    return [...this.store.usersByEmail.values()].find((u) => u.id === id) ?? null;
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    const user = [...this.store.usersByEmail.values()].find((u) => u.id === id);
    if (!user) return;
    this.store.usersByEmail.set(user.email, { ...user, passwordHash });
  }

  async findAdminByTenantId(tenantId: string): Promise<FakeUserRecord | null> {
    return (
      [...this.store.usersByEmail.values()].find(
        (u) => u.tenantId === tenantId && u.role === 'tenant_admin'
      ) ?? null
    );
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

export class FakePasswordResetRepository {
  constructor(private store: FakeStore) {}

  async create(userId: string, otpHash: string, expiresAt: Date): Promise<PasswordResetOtp> {
    const otp: PasswordResetOtp = {
      id: randomUUID(),
      userId,
      otpHash,
      attempts: 0,
      expiresAt,
      usedAt: null,
      createdAt: new Date(),
    };
    this.store.passwordResetTokens.set(otp.id, otp);
    return otp;
  }

  async findLatestActiveByUserId(userId: string): Promise<PasswordResetOtp | null> {
    const now = new Date();
    const candidates = [...this.store.passwordResetTokens.values()]
      .filter((t) => t.userId === userId && !t.usedAt && t.expiresAt > now)
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
    return candidates[0] ?? null;
  }

  async incrementAttempts(id: string): Promise<void> {
    const otp = this.store.passwordResetTokens.get(id);
    if (!otp) return;
    this.store.passwordResetTokens.set(id, { ...otp, attempts: otp.attempts + 1 });
  }

  async markUsed(id: string): Promise<void> {
    const otp = this.store.passwordResetTokens.get(id);
    if (!otp) return;
    this.store.passwordResetTokens.set(id, { ...otp, usedAt: new Date() });
  }
}

export class FakeInvoiceRepository {
  constructor(private store: FakeStore) {}

  async findById(id: string): Promise<Invoice | null> {
    return this.store.invoices.get(id) ?? null;
  }

  async create(data: {
    tenantId: string;
    subscriptionId: string | null;
    invoiceNumber: string;
    amount: number;
    dueDate: Date;
  }): Promise<Invoice> {
    const invoice: Invoice = {
      id: randomUUID(),
      tenantId: data.tenantId,
      subscriptionId: data.subscriptionId,
      invoiceNumber: data.invoiceNumber,
      amount: data.amount,
      status: 'unpaid',
      issuedAt: new Date(),
      dueDate: data.dueDate,
      paidAt: null,
    };
    this.store.invoices.set(invoice.id, invoice);
    return invoice;
  }

  async markPaid(id: string): Promise<Invoice> {
    const invoice = this.store.invoices.get(id);
    if (!invoice) throw new Error('Invoice tidak ditemukan setelah proses update');
    const updated: Invoice = { ...invoice, status: 'paid', paidAt: new Date() };
    this.store.invoices.set(id, updated);
    return updated;
  }

  async list(params: {
    tenantId?: string | undefined;
    status?: InvoiceStatus | undefined;
    page: number;
    limit: number;
  }): Promise<{ items: Invoice[]; totalItems: number }> {
    let all = [...this.store.invoices.values()];
    if (params.tenantId) all = all.filter((i) => i.tenantId === params.tenantId);
    if (params.status) all = all.filter((i) => i.status === params.status);

    const totalItems = all.length;
    const start = (params.page - 1) * params.limit;
    return { items: all.slice(start, start + params.limit), totalItems };
  }
}

export class FakeEmailService {
  sentEmails: SendEmailInput[] = [];

  async send(input: SendEmailInput): Promise<void> {
    this.sentEmails.push(input);
  }
}