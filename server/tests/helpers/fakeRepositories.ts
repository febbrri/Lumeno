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
import type { Invoice, InvoiceStatus, InvoiceWithTenant } from '@/domain/invoices';
import type {
  ActivityLog,
  CreateActivityLogInput,
  ListActivityLogsParams,
} from '@/domain/activityLogs';
import type { ActiveSubscriptionBilling, PlanSnapshot, SubscriptionRenewal } from '@/domain/billing';
import { monthlyRecurringAmount, resolveBillingTerms } from '@/domain/billing';
import type { SendEmailInput } from '@/infrastructure/email/EmailService';
import { AppError } from '@/domain/errors';
import type {
  Feature,
  FeatureType,
  CreateFeatureInput,
  Plan,
  CreatePlanInput,
  UpdatePlanInput,
  ListPlansParams,
  PlanStatus,
  PlanFeatureItem,
  Subscription,
  SubscriptionStatus,
  SubscriptionOverrideItem,
} from '@/domain/entitlements';
import { parseFeatureValue } from '@/domain/entitlements';

export interface FakeUserRecord extends User {
  passwordHash: string;
}

export interface FakePlanRecord {
  id: string;
  name: string;
  price: number;
  billingCycle: string;
  description?: string | null;
  status?: PlanStatus;
  createdAt?: Date;
}

export interface FakeSubscriptionRecord {
  id: string;
  tenantId: string;
  planId: string;
  status: string;
  priceSnapshot?: number | string | null;
  billingCycleSnapshot?: string | null;
  startDate?: Date;
  endDate?: Date;
  createdAt?: Date;
}

export interface FakeFeatureRecord {
  id: string;
  code: string;
  name: string;
  description: string | null;
  type: FeatureType;
}

export interface FakeStore {
  tenants: Map<string, Tenant>;
  usersByEmail: Map<string, FakeUserRecord>;
  plansById: Map<string, FakePlanRecord>;
  subscriptionsByTenantId: Map<string, FakeSubscriptionRecord>;
  passwordResetTokens: Map<string, PasswordResetOtp>;
  invoices: Map<string, Invoice>;
  featuresByCode: Map<string, FakeFeatureRecord>;
  planFeaturesByPlanId: Map<string, Map<string, string>>;
  subscriptionOverrides: Map<string, Map<string, string>>;
  activityLogs: ActivityLog[];
}

export function createFakeStore(): FakeStore {
  return {
    tenants: new Map(),
    usersByEmail: new Map(),
    plansById: new Map(),
    subscriptionsByTenantId: new Map(),
    passwordResetTokens: new Map(),
    invoices: new Map(),
    featuresByCode: new Map(),
    planFeaturesByPlanId: new Map(),
    subscriptionOverrides: new Map(),
    activityLogs: [],
  };
}

export function seedPlan(store: FakeStore, plan: FakePlanRecord) {
  store.plansById.set(plan.id, plan);
}

export function seedSubscription(store: FakeStore, sub: Omit<FakeSubscriptionRecord, 'id'> & { id?: string }) {
  store.subscriptionsByTenantId.set(sub.tenantId, { id: sub.id ?? randomUUID(), ...sub });
}

export function seedFeature(
  store: FakeStore,
  feature: Omit<FakeFeatureRecord, 'id' | 'description'> & { id?: string; description?: string | null }
): FakeFeatureRecord {
  const record: FakeFeatureRecord = {
    id: feature.id ?? randomUUID(),
    code: feature.code,
    name: feature.name,
    description: feature.description ?? null,
    type: feature.type,
  };
  store.featuresByCode.set(record.code, record);
  return record;
}

export function seedPlanFeature(store: FakeStore, params: { planId: string; featureCode: string; value: string }) {
  const feature = store.featuresByCode.get(params.featureCode);
  if (!feature) {
    throw new Error(`seedPlanFeature: feature code "${params.featureCode}" belum di-seed`);
  }
  const map = store.planFeaturesByPlanId.get(params.planId) ?? new Map<string, string>();
  map.set(feature.id, params.value);
  store.planFeaturesByPlanId.set(params.planId, map);
}

export function seedOverride(store: FakeStore, params: { subscriptionId: string; featureCode: string; value: string }) {
  const feature = store.featuresByCode.get(params.featureCode);
  if (!feature) {
    throw new Error(`seedOverride: feature code "${params.featureCode}" belum di-seed`);
  }
  const map = store.subscriptionOverrides.get(params.subscriptionId) ?? new Map<string, string>();
  map.set(feature.id, params.value);
  store.subscriptionOverrides.set(params.subscriptionId, map);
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

  async findActiveSubscriptionWithPlan(tenantId: string): Promise<ActiveSubscriptionBilling | null> {
    const sub = this.store.subscriptionsByTenantId.get(tenantId);
    if (!sub || sub.status !== 'active') return null;

    const plan = this.store.plansById.get(sub.planId);
    if (!plan) return null;

    return {
      subscriptionId: sub.id,
      planPrice: plan.price,
      priceSnapshot:
        sub.priceSnapshot !== undefined && sub.priceSnapshot !== null ? Number(sub.priceSnapshot) : null,
    };
  }

  async createWithAdmin(
    tenantData: CreateTenantInput,
    adminData: CreateAdminUserInput,
    subscriptionData: {
      planId: string;
      status: SubscriptionStatus;
      startDate: Date;
      endDate: Date;
      priceSnapshot?: number | string | null;
      billingCycleSnapshot?: string | null;
    }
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
      storageUsedMb: 0,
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
    this.store.subscriptionsByTenantId.set(tenantId, {
      id: randomUUID(),
      tenantId,
      planId: subscriptionData.planId,
      status: subscriptionData.status,
      priceSnapshot: subscriptionData.priceSnapshot ?? null,
      billingCycleSnapshot: subscriptionData.billingCycleSnapshot ?? null,
      startDate: subscriptionData.startDate,
      endDate: subscriptionData.endDate,
      createdAt: new Date(),
    });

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

  async updateName(id: string, name: string): Promise<void> {
    const user = [...this.store.usersByEmail.values()].find((u) => u.id === id);
    if (!user) return;
    this.store.usersByEmail.set(user.email, { ...user, name });
  }

  async findAdminByTenantId(tenantId: string): Promise<FakeUserRecord | null> {
    return (
      [...this.store.usersByEmail.values()].find(
        (u) => u.tenantId === tenantId && u.role === 'tenant_admin'
      ) ?? null
    );
  }

  async countStaffByTenant(tenantId: string): Promise<number> {
    return [...this.store.usersByEmail.values()].filter(
      (u) => u.tenantId === tenantId && (u.role === 'tenant_admin' || u.role === 'teacher')
    ).length;
  }

  async create(input: {
    tenantId: string;
    name: string;
    email: string;
    passwordHash: string;
    role: FakeUserRecord['role'];
  }): Promise<FakeUserRecord> {
    const user: FakeUserRecord = {
      id: randomUUID(),
      tenantId: input.tenantId,
      name: input.name,
      email: input.email,
      passwordHash: input.passwordHash,
      role: input.role,
      createdAt: new Date(),
    };
    this.store.usersByEmail.set(user.email, user);
    return user;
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
      const terms = resolveBillingTerms(
        {
          priceSnapshot:
            sub.priceSnapshot !== undefined && sub.priceSnapshot !== null ? Number(sub.priceSnapshot) : null,
          billingCycleSnapshot: sub.billingCycleSnapshot ?? null,
        },
        plan
      );
      mrr += monthlyRecurringAmount(terms);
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

  async reserveAttempt(id: string, maxAttempts: number): Promise<boolean> {
    const otp = this.store.passwordResetTokens.get(id);
    if (!otp || otp.usedAt || otp.expiresAt <= new Date() || otp.attempts >= maxAttempts) return false;
    this.store.passwordResetTokens.set(id, { ...otp, attempts: otp.attempts + 1 });
    return true;
  }

  async markUsed(id: string): Promise<boolean> {
    const otp = this.store.passwordResetTokens.get(id);
    if (!otp || otp.usedAt) return false;
    this.store.passwordResetTokens.set(id, { ...otp, usedAt: new Date() });
    return true;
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

  async markPaid(id: string, renewal?: SubscriptionRenewal | null): Promise<Invoice> {
    const invoice = this.store.invoices.get(id);
    if (!invoice) throw new Error('Invoice tidak ditemukan setelah proses update');
    if (invoice.status !== 'unpaid' && invoice.status !== 'overdue') {
      throw new AppError('Invoice ini udah berstatus paid atau dibatalkan, gak bisa ditandai lunas', 409);
    }

    const updated: Invoice = { ...invoice, status: 'paid', paidAt: new Date() };
    this.store.invoices.set(id, updated);

    if (renewal) {
      for (const [tenantId, sub] of this.store.subscriptionsByTenantId.entries()) {
        if (sub.id === renewal.subscriptionId) {
          this.store.subscriptionsByTenantId.set(tenantId, {
            ...sub,
            endDate: renewal.endDate,
            status: renewal.status,
          });
        }
      }
    }

    return updated;
  }

  async list(params: {
    tenantId?: string | undefined;
    status?: InvoiceStatus | undefined;
    page: number;
    limit: number;
  }): Promise<{ items: InvoiceWithTenant[]; totalItems: number }> {
    let all = [...this.store.invoices.values()];
    if (params.tenantId) all = all.filter((i) => i.tenantId === params.tenantId);
    if (params.status) all = all.filter((i) => i.status === params.status);

    all.sort((a, b) => (b.issuedAt?.getTime() ?? 0) - (a.issuedAt?.getTime() ?? 0) || b.id.localeCompare(a.id));

    const totalItems = all.length;
    const start = (params.page - 1) * params.limit;
    const items = all.slice(start, start + params.limit).map((invoice) => {
      const tenant = this.store.tenants.get(invoice.tenantId);
      return { ...invoice, tenantName: tenant?.name ?? null, tenantSlug: tenant?.slug ?? null };
    });
    return { items, totalItems };
  }
}

export class FakeEmailService {
  sentEmails: SendEmailInput[] = [];

  async send(input: SendEmailInput): Promise<void> {
    this.sentEmails.push(input);
  }
}

export class FakeEntitlementRepository {
  constructor(private store: FakeStore) {}

  private toFeature(record: FakeFeatureRecord): Feature {
    return { id: record.id, code: record.code, name: record.name, description: record.description, type: record.type };
  }

  private toPlan(record: FakePlanRecord): Plan {
    return {
      id: record.id,
      name: record.name,
      price: record.price,
      billingCycle: record.billingCycle,
      description: record.description ?? null,
      status: record.status ?? 'active',
      createdAt: record.createdAt ?? null,
    };
  }

  private toSubscription(record: FakeSubscriptionRecord): Subscription {
    return {
      id: record.id,
      tenantId: record.tenantId,
      planId: record.planId,
      status: record.status as SubscriptionStatus,
      priceSnapshot:
        record.priceSnapshot !== undefined && record.priceSnapshot !== null
          ? Number(record.priceSnapshot)
          : null,
      billingCycleSnapshot: record.billingCycleSnapshot ?? null,
      startDate: record.startDate ?? new Date(),
      endDate: record.endDate ?? new Date(),
      createdAt: record.createdAt ?? null,
    };
  }

  private findFeatureRecordById(id: string): FakeFeatureRecord | undefined {
    return [...this.store.featuresByCode.values()].find((f) => f.id === id);
  }

  async createFeature(input: CreateFeatureInput): Promise<Feature> {
    const record: FakeFeatureRecord = {
      id: randomUUID(),
      code: input.code,
      name: input.name,
      description: input.description ?? null,
      type: input.type,
    };
    this.store.featuresByCode.set(record.code, record);
    return this.toFeature(record);
  }

  async findFeatureByCode(code: string): Promise<Feature | null> {
    const record = this.store.featuresByCode.get(code);
    return record ? this.toFeature(record) : null;
  }

  async findFeatureById(id: string): Promise<Feature | null> {
    const record = this.findFeatureRecordById(id);
    return record ? this.toFeature(record) : null;
  }

  async listFeatures(): Promise<Feature[]> {
    return [...this.store.featuresByCode.values()].map((f) => this.toFeature(f));
  }

  async createPlan(input: CreatePlanInput): Promise<Plan> {
    const record: FakePlanRecord = {
      id: randomUUID(),
      name: input.name,
      price: input.price,
      billingCycle: input.billingCycle,
      description: input.description ?? null,
      createdAt: new Date(),
    };
    this.store.plansById.set(record.id, record);
    return this.toPlan(record);
  }

  async findPlanById(id: string): Promise<Plan | null> {
    const record = this.store.plansById.get(id);
    return record ? this.toPlan(record) : null;
  }

  async listPlans(params: ListPlansParams = {}): Promise<Plan[]> {
    return [...this.store.plansById.values()]
      .map((p) => this.toPlan(p))
      .filter((p) => (params.status ? p.status === params.status : true))
      .sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
  }

  async findPlanByName(name: string, excludePlanId?: string): Promise<Plan | null> {
    const needle = name.trim().toLowerCase();
    const record = [...this.store.plansById.values()].find(
      (p) => p.name.trim().toLowerCase() === needle && p.id !== excludePlanId
    );
    return record ? this.toPlan(record) : null;
  }

  async updatePlan(id: string, input: UpdatePlanInput): Promise<Plan> {
    const record = this.store.plansById.get(id);
    if (!record) throw new Error('Plan tidak ditemukan setelah proses update');
    const updated: FakePlanRecord = {
      ...record,
      name: input.name !== undefined ? input.name : record.name,
      price: input.price !== undefined ? input.price : record.price,
      billingCycle: input.billingCycle !== undefined ? input.billingCycle : record.billingCycle,
      description: input.description !== undefined ? input.description : record.description ?? null,
    };
    this.store.plansById.set(id, updated);
    return this.toPlan(updated);
  }

  async updatePlanStatus(id: string, status: PlanStatus): Promise<Plan> {
    const record = this.store.plansById.get(id);
    if (!record) throw new Error('Plan tidak ditemukan setelah proses update status');
    const updated: FakePlanRecord = { ...record, status };
    this.store.plansById.set(id, updated);
    return this.toPlan(updated);
  }

  async setPlanFeature(planId: string, featureId: string, value: string): Promise<void> {
    const map = this.store.planFeaturesByPlanId.get(planId) ?? new Map<string, string>();
    map.set(featureId, value);
    this.store.planFeaturesByPlanId.set(planId, map);
  }

  async removePlanFeature(planId: string, featureId: string): Promise<void> {
    this.store.planFeaturesByPlanId.get(planId)?.delete(featureId);
  }

  async getPlanFeatureValue(planId: string, featureId: string): Promise<string | null> {
    return this.store.planFeaturesByPlanId.get(planId)?.get(featureId) ?? null;
  }

  async listPlanFeatures(planId: string): Promise<PlanFeatureItem[]> {
    const map = this.store.planFeaturesByPlanId.get(planId);
    if (!map) return [];

    const items: PlanFeatureItem[] = [];
    for (const [featureId, rawValue] of map.entries()) {
      const feature = this.findFeatureRecordById(featureId);
      if (!feature) continue;
      items.push({
        featureId,
        featureCode: feature.code,
        featureName: feature.name,
        featureType: feature.type,
        value: parseFeatureValue(feature.type, rawValue),
      });
    }
    return items;
  }

  async createSubscription(data: {
    tenantId: string;
    planId: string;
    status: SubscriptionStatus;
    priceSnapshot?: number | string | null;
    billingCycleSnapshot?: string | null;
    startDate: Date;
    endDate: Date;
  }): Promise<Subscription> {
    const record: FakeSubscriptionRecord = {
      id: randomUUID(),
      tenantId: data.tenantId,
      planId: data.planId,
      status: data.status,
      priceSnapshot: data.priceSnapshot ?? null,
      billingCycleSnapshot: data.billingCycleSnapshot ?? null,
      startDate: data.startDate,
      endDate: data.endDate,
      createdAt: new Date(),
    };
    this.store.subscriptionsByTenantId.set(data.tenantId, record);
    return this.toSubscription(record);
  }

  async findSubscriptionByTenantId(tenantId: string): Promise<Subscription | null> {
    const record = this.store.subscriptionsByTenantId.get(tenantId);
    return record ? this.toSubscription(record) : null;
  }

  async findSubscriptionById(id: string): Promise<Subscription | null> {
    const record = [...this.store.subscriptionsByTenantId.values()].find((s) => s.id === id);
    return record ? this.toSubscription(record) : null;
  }

  async updateSubscriptionPlan(tenantId: string, planId: string, snapshot: PlanSnapshot): Promise<Subscription> {
    const record = this.store.subscriptionsByTenantId.get(tenantId);
    if (!record) throw new Error('Subscription tidak ditemukan setelah proses update plan');
    const updated = {
      ...record,
      planId,
      priceSnapshot: snapshot.priceSnapshot,
      billingCycleSnapshot: snapshot.billingCycleSnapshot,
    };
    this.store.subscriptionsByTenantId.set(tenantId, updated);
    return this.toSubscription(updated);
  }

  async updateSubscriptionStatus(tenantId: string, status: SubscriptionStatus): Promise<Subscription> {
    const record = this.store.subscriptionsByTenantId.get(tenantId);
    if (!record) throw new Error('Subscription tidak ditemukan setelah proses update status');
    const updated = { ...record, status };
    this.store.subscriptionsByTenantId.set(tenantId, updated);
    return this.toSubscription(updated);
  }

  async setOverride(subscriptionId: string, featureId: string, value: string): Promise<void> {
    const map = this.store.subscriptionOverrides.get(subscriptionId) ?? new Map<string, string>();
    map.set(featureId, value);
    this.store.subscriptionOverrides.set(subscriptionId, map);
  }

  async removeOverride(subscriptionId: string, featureId: string): Promise<void> {
    this.store.subscriptionOverrides.get(subscriptionId)?.delete(featureId);
  }

  async findOverrideValue(subscriptionId: string, featureId: string): Promise<string | null> {
    return this.store.subscriptionOverrides.get(subscriptionId)?.get(featureId) ?? null;
  }

  async listOverrides(subscriptionId: string): Promise<SubscriptionOverrideItem[]> {
    const map = this.store.subscriptionOverrides.get(subscriptionId);
    if (!map) return [];

    const items: SubscriptionOverrideItem[] = [];
    for (const [featureId, rawValue] of map.entries()) {
      const feature = this.findFeatureRecordById(featureId);
      if (!feature) continue;
      items.push({
        featureId,
        featureCode: feature.code,
        featureName: feature.name,
        featureType: feature.type,
        value: parseFeatureValue(feature.type, rawValue),
      });
    }
    return items;
  }
}

export class FakeActivityLogRepository {
  constructor(private store: FakeStore) {}

  async create(data: CreateActivityLogInput): Promise<void> {
    const tenant = data.tenantId ? this.store.tenants.get(data.tenantId) : undefined;
    this.store.activityLogs.push({
      id: randomUUID(),
      ...data,
      tenantName: tenant?.name ?? null,
      tenantSlug: tenant?.slug ?? null,
      createdAt: new Date(),
    });
  }

  async list(params: ListActivityLogsParams): Promise<{ items: ActivityLog[]; totalItems: number }> {
    let all = [...this.store.activityLogs].reverse();
    if (params.tenantId) all = all.filter((log) => log.tenantId === params.tenantId);
    if (params.role) all = all.filter((log) => log.role === params.role);
    if (params.status) all = all.filter((log) => log.status === params.status);

    all.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const start = (params.page - 1) * params.limit;
    return { items: all.slice(start, start + params.limit), totalItems: all.length };
  }
}
