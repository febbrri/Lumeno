import { randomUUID } from 'crypto';
import type {
  Tenant,
  TenantStatus,
  CreateTenantInput,
  TenantListItem,
  UpdateTenantInput,
} from '@/domain/tenants';
import type {
  CreateAdminUserInput,
  ListTenantUsersParams,
  ManagedUserRole,
  TenantUserListItem,
  UpdateUserInput,
  User,
  UserStatus,
} from '@/domain/users';
import type { Course, CourseListItem, ListCoursesParams } from '@/domain/courses';
import type {
  ClassListItem,
  ClassMentorItem,
  ClassMilestone,
  ClassStatus,
  ClassStudentRow,
  CreateClassRecord,
  CreateMilestoneRecord,
  LearningClass,
  ListClassesParams,
  ListClassStudentsParams,
  UpdateClassRecord,
  UpdateMilestoneRecord,
} from '@/domain/classes';
import type { ContentCatalogPage, ContentCourse, ContentCourseWithSyllabus, CourseContentProvider } from '@/domain/courseContent';
import type {
  CourseEnrollmentRow,
  CreateEnrollmentInput,
  Enrollment,
  EnrollmentListItem,
  EnrollmentRecord,
  EnrollmentStatus,
  ListCourseEnrollmentsParams,
  ListIndividualEnrollmentsParams,
  StudentLearningHistoryItem,
  UpdateEnrollmentDatesRecord,
} from '@/domain/enrollments';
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

export type FakeClassRecord = LearningClass;

export interface FakeStore {
  tenants: Map<string, Tenant>;
  courses: Map<string, Course>;
  enrollments: Map<string, Enrollment>;
  classes: Map<string, FakeClassRecord>;
  classMentors: Map<string, string[]>;
  milestones: Map<string, ClassMilestone>;
  completedLessons: Map<string, number>;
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
    courses: new Map(),
    enrollments: new Map(),
    classes: new Map(),
    classMentors: new Map(),
    milestones: new Map(),
    completedLessons: new Map(),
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
      status: 'active',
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
      status: 'active',
      createdAt: new Date(),
    };
    this.store.usersByEmail.set(user.email, user);
    return user;
  }

  async updateProfile(id: string, input: UpdateUserInput): Promise<void> {
    const user = [...this.store.usersByEmail.values()].find((u) => u.id === id);
    if (!user) return;
    const updated: FakeUserRecord = {
      ...user,
      name: input.name ?? user.name,
      email: input.email ?? user.email,
      role: input.role ?? user.role,
    };
    this.store.usersByEmail.delete(user.email);
    this.store.usersByEmail.set(updated.email, updated);
  }

  async updateStatus(id: string, status: UserStatus): Promise<void> {
    const user = [...this.store.usersByEmail.values()].find((u) => u.id === id);
    if (!user) return;
    this.store.usersByEmail.set(user.email, { ...user, status });
  }

  async listByTenant(params: ListTenantUsersParams): Promise<{ items: TenantUserListItem[]; totalItems: number }> {
    const needle = params.search?.toLowerCase();
    let all = [...this.store.usersByEmail.values()].filter(
      (u) => u.tenantId === params.tenantId && (params.roles as readonly string[]).includes(u.role)
    );
    if (params.status) all = all.filter((u) => u.status === params.status);
    if (needle) all = all.filter((u) => u.name.toLowerCase().includes(needle) || u.email.toLowerCase().includes(needle));
    all.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));

    const start = (params.page - 1) * params.limit;
    const items = all.slice(start, start + params.limit).map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role as ManagedUserRole,
      status: u.status,
      createdAt: u.createdAt,
    }));
    return { items, totalItems: all.length };
  }

  async findByIds(ids: string[]): Promise<FakeUserRecord[]> {
    return [...this.store.usersByEmail.values()].filter((u) => ids.includes(u.id));
  }

  async countByRole(tenantId: string, status?: UserStatus): Promise<Record<ManagedUserRole, number>> {
    const result: Record<ManagedUserRole, number> = { student: 0, teacher: 0, curriculum: 0, tenant_admin: 0 };
    for (const user of this.store.usersByEmail.values()) {
      if (user.tenantId !== tenantId) continue;
      if (status && user.status !== status) continue;
      if (user.role === 'student' || user.role === 'teacher' || user.role === 'curriculum' || user.role === 'tenant_admin') result[user.role] += 1;
    }
    return result;
  }
}

export class FakeCourseRepository {
  constructor(private store: FakeStore) {}

  async findById(id: string): Promise<Course | null> {
    return this.store.courses.get(id) ?? null;
  }

  async countByTenant(tenantId: string): Promise<number> {
    return [...this.store.courses.values()].filter((c) => c.tenantId === tenantId).length;
  }

  async findByTenantAndStrapiId(tenantId: string, strapiCourseId: string): Promise<Course | null> {
    return (
      [...this.store.courses.values()].find((c) => c.tenantId === tenantId && c.strapiCourseId === strapiCourseId) ?? null
    );
  }

  async findRegisteredStrapiIds(tenantId: string, strapiCourseIds: string[]): Promise<Set<string>> {
    return new Set(
      [...this.store.courses.values()]
        .filter((c) => c.tenantId === tenantId && strapiCourseIds.includes(c.strapiCourseId))
        .map((c) => c.strapiCourseId)
    );
  }

  async create(input: { tenantId: string; strapiCourseId: string; name: string; learningType?: Course['learningType'] | undefined }): Promise<Course> {
    const course: Course = {
      id: randomUUID(),
      tenantId: input.tenantId,
      strapiCourseId: input.strapiCourseId,
      name: input.name,
      learningType: input.learningType ?? 'sequential',
      gradingStyle: null,
      createdAt: new Date(),
    };
    this.store.courses.set(course.id, course);
    return course;
  }

  async listByTenant(params: ListCoursesParams): Promise<{ items: CourseListItem[]; totalItems: number }> {
    const needle = params.search?.toLowerCase();
    let all = [...this.store.courses.values()].filter((c) => c.tenantId === params.tenantId);
    if (needle) all = all.filter((c) => c.name.toLowerCase().includes(needle));
    all.sort((a, b) => a.name.localeCompare(b.name));
    const start = (params.page - 1) * params.limit;
    const items = all.slice(start, start + params.limit).map((c) => ({
      ...c,
      activeEnrollments: [...this.store.enrollments.values()].filter((e) => e.courseId === c.id && e.status === 'active').length,
      classCount: [...this.store.classes.values()].filter((k) => k.courseId === c.id).length,
    }));
    return { items, totalItems: all.length };
  }
}

export class FakeClassRepository {
  constructor(private store: FakeStore) {}

  private mentorIdsOf(classId: string): string[] {
    return this.store.classMentors.get(classId) ?? [];
  }

  private userById(id: string) {
    return [...this.store.usersByEmail.values()].find((u) => u.id === id);
  }

  async create(input: CreateClassRecord): Promise<LearningClass> {
    const record: LearningClass = {
      id: randomUUID(),
      tenantId: input.tenantId,
      courseId: input.courseId,
      name: input.name,
      status: 'active',
      scheduleNote: input.scheduleNote,
      startDate: input.startDate,
      endDate: input.endDate,
      createdAt: new Date(),
    };
    this.store.classes.set(record.id, record);
    this.store.classMentors.set(record.id, [...input.mentorIds]);
    return record;
  }

  async findById(id: string): Promise<LearningClass | null> {
    return this.store.classes.get(id) ?? null;
  }

  async list(params: ListClassesParams): Promise<{ items: ClassListItem[]; totalItems: number }> {
    const needle = params.search?.toLowerCase();
    let all = [...this.store.classes.values()].filter((c) => c.tenantId === params.tenantId);
    if (params.status) all = all.filter((c) => c.status === params.status);
    if (params.courseId) all = all.filter((c) => c.courseId === params.courseId);
    if (needle) all = all.filter((c) => c.name.toLowerCase().includes(needle));
    all.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0) || b.id.localeCompare(a.id));

    const start = (params.page - 1) * params.limit;
    const items = all.slice(start, start + params.limit).map((c) => {
      const mentorNames = this.mentorIdsOf(c.id)
        .map((id) => this.userById(id)?.name)
        .filter((name): name is string => !!name)
        .sort((a, b) => a.localeCompare(b));
      return {
        ...c,
        courseName: this.store.courses.get(c.courseId)?.name ?? null,
        mentorNames,
        mentorCount: this.mentorIdsOf(c.id).length,
        activeStudents: [...this.store.enrollments.values()].filter((e) => e.classId === c.id && e.status === 'active').length,
      };
    });
    return { items, totalItems: all.length };
  }

  async countByStatus(tenantId: string): Promise<Record<ClassStatus, number>> {
    const result: Record<ClassStatus, number> = { active: 0, completed: 0 };
    for (const c of this.store.classes.values()) if (c.tenantId === tenantId) result[c.status] += 1;
    return result;
  }

  async countByCourse(tenantId: string, courseId: string): Promise<number> {
    return [...this.store.classes.values()].filter((c) => c.tenantId === tenantId && c.courseId === courseId).length;
  }

  async countByMentor(tenantId: string, mentorId: string): Promise<number> {
    return [...this.store.classes.values()].filter((c) => c.tenantId === tenantId && this.mentorIdsOf(c.id).includes(mentorId)).length;
  }

  async update(id: string, changes: UpdateClassRecord): Promise<LearningClass> {
    const current = this.store.classes.get(id);
    if (!current) throw new Error('Kelas tidak ditemukan setelah proses update');
    const updated: LearningClass = {
      ...current,
      name: changes.name !== undefined ? changes.name : current.name,
      scheduleNote: changes.scheduleNote !== undefined ? changes.scheduleNote : current.scheduleNote,
      startDate: changes.startDate !== undefined ? changes.startDate : current.startDate,
      endDate: changes.endDate !== undefined ? changes.endDate : current.endDate,
      status: changes.status !== undefined ? changes.status : current.status,
    };
    this.store.classes.set(id, updated);
    return updated;
  }

  async listMentors(classId: string): Promise<ClassMentorItem[]> {
    const items: ClassMentorItem[] = [];
    for (const mentorId of this.mentorIdsOf(classId)) {
      const user = this.userById(mentorId);
      if (user) items.push({ mentorId, name: user.name, email: user.email, status: user.status, assignedAt: new Date() });
    }
    return items.sort((a, b) => a.name.localeCompare(b.name));
  }

  async hasMentor(classId: string, mentorId: string): Promise<boolean> {
    return this.mentorIdsOf(classId).includes(mentorId);
  }

  async addMentor(classId: string, mentorId: string): Promise<void> {
    this.store.classMentors.set(classId, [...this.mentorIdsOf(classId), mentorId]);
  }

  async removeMentor(classId: string, mentorId: string): Promise<void> {
    this.store.classMentors.set(classId, this.mentorIdsOf(classId).filter((id) => id !== mentorId));
  }

  async countMentors(classId: string): Promise<number> {
    return this.mentorIdsOf(classId).length;
  }
}

export class FakeClassMilestoneRepository {
  constructor(private store: FakeStore) {}

  private forClass(classId: string): ClassMilestone[] {
    return [...this.store.milestones.values()]
      .filter((m) => m.classId === classId)
      .sort((a, b) => a.sortOrder - b.sortOrder || (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0));
  }

  async list(classId: string): Promise<ClassMilestone[]> {
    return this.forClass(classId);
  }

  async count(classId: string): Promise<number> {
    return this.forClass(classId).length;
  }

  async findById(classId: string, milestoneId: string): Promise<ClassMilestone | null> {
    const found = this.store.milestones.get(milestoneId);
    return found && found.classId === classId ? found : null;
  }

  async create(input: CreateMilestoneRecord): Promise<ClassMilestone> {
    const existing = this.forClass(input.classId);
    const milestone: ClassMilestone = {
      id: randomUUID(),
      classId: input.classId,
      title: input.title,
      description: input.description,
      dueDate: input.dueDate,
      sortOrder: existing.length === 0 ? 0 : Math.max(...existing.map((m) => m.sortOrder)) + 1,
      createdAt: new Date(),
    };
    this.store.milestones.set(milestone.id, milestone);
    return milestone;
  }

  async update(classId: string, milestoneId: string, changes: UpdateMilestoneRecord): Promise<ClassMilestone> {
    const current = await this.findById(classId, milestoneId);
    if (!current) throw new Error('Milestone tidak ditemukan setelah proses update');
    const updated: ClassMilestone = {
      ...current,
      title: changes.title !== undefined ? changes.title : current.title,
      description: changes.description !== undefined ? changes.description : current.description,
      dueDate: changes.dueDate !== undefined ? changes.dueDate : current.dueDate,
    };
    this.store.milestones.set(milestoneId, updated);
    return updated;
  }

  async delete(classId: string, milestoneId: string): Promise<void> {
    const found = await this.findById(classId, milestoneId);
    if (found) this.store.milestones.delete(milestoneId);
  }

  async reorder(classId: string, orderedIds: string[]): Promise<void> {
    orderedIds.forEach((id, index) => {
      const found = this.store.milestones.get(id);
      if (found && found.classId === classId) this.store.milestones.set(id, { ...found, sortOrder: index });
    });
  }
}

export class FakeContentProvider implements CourseContentProvider {
  courses = new Map<string, ContentCourseWithSyllabus>();
  unavailable = false;
  calls = { getCourse: 0, getCourseWithSyllabus: 0, listCourses: 0 };

  add(course: { id: string; name: string; tenantId: string | null; description?: string | null; lessons?: number; modules?: number }): void {
    const moduleCount = course.modules ?? 1;
    const lessonsPerModule = course.lessons ?? 0;
    const modules = Array.from({ length: moduleCount }, (_, mi) => ({
      id: `${course.id}-m${mi}`,
      title: `Bab ${mi + 1}`,
      order: mi,
      lessons: Array.from({ length: lessonsPerModule }, (_, li) => ({
        id: `${course.id}-m${mi}-l${li}`,
        title: `Lesson ${mi + 1}.${li + 1}`,
        order: li,
        lessonType: 'text',
      })),
    }));
    this.courses.set(course.id, {
      id: course.id,
      name: course.name,
      description: course.description ?? null,
      tenantId: course.tenantId,
      syllabus: { modules, totalLessons: moduleCount * lessonsPerModule },
    });
  }

  private guard(): void {
    if (this.unavailable) {
      throw new AppError('Layanan konten (Strapi) tidak dapat dihubungi', 503);
    }
  }

  async getCourse(id: string): Promise<ContentCourse | null> {
    this.calls.getCourse += 1;
    this.guard();
    const found = this.courses.get(id);
    return found ? { id: found.id, name: found.name, description: found.description, tenantId: found.tenantId } : null;
  }

  async getCourseWithSyllabus(id: string): Promise<ContentCourseWithSyllabus | null> {
    this.calls.getCourseWithSyllabus += 1;
    this.guard();
    return this.courses.get(id) ?? null;
  }

  async listCourses(params: { tenantId: string; page: number; pageSize: number }): Promise<ContentCatalogPage> {
    this.calls.listCourses += 1;
    this.guard();
    const all = [...this.courses.values()].filter((c) => c.tenantId === params.tenantId);
    const start = (params.page - 1) * params.pageSize;
    return {
      items: all.slice(start, start + params.pageSize).map((c) => ({ id: c.id, name: c.name, description: c.description, tenantId: c.tenantId })),
      total: all.length,
    };
  }
}

export class FakeEnrollmentRepository {
  constructor(private store: FakeStore) {}

  private users() {
    return [...this.store.usersByEmail.values()];
  }

  private userName(id: string | null): string | null {
    if (!id) return null;
    return this.users().find((u) => u.id === id)?.name ?? null;
  }

  private all(): Enrollment[] {
    return [...this.store.enrollments.values()];
  }

  async countActiveByTenant(tenantId: string): Promise<number> {
    return this.all().filter((e) => e.tenantId === tenantId && e.status === 'active').length;
  }

  async countDistinctActiveStudents(tenantId: string): Promise<number> {
    return new Set(this.all().filter((e) => e.tenantId === tenantId && e.status === 'active').map((e) => e.studentId)).size;
  }

  async create(input: CreateEnrollmentInput): Promise<Enrollment> {
    const enrollment: Enrollment = {
      id: randomUUID(),
      tenantId: input.tenantId,
      studentId: input.studentId,
      courseId: input.courseId ?? null,
      classId: input.classId ?? null,
      mentorId: input.mentorId ?? null,
      status: 'active',
      startDate: input.startDate ?? null,
      endDate: input.endDate ?? null,
      createdAt: new Date(),
    };
    this.store.enrollments.set(enrollment.id, enrollment);
    return enrollment;
  }

  async createMany(inputs: CreateEnrollmentInput[]): Promise<Enrollment[]> {
    const created: Enrollment[] = [];
    for (const input of inputs) created.push(await this.create(input));
    return created;
  }

  async findById(id: string): Promise<Enrollment | null> {
    return this.store.enrollments.get(id) ?? null;
  }

  async findActiveByStudentAndCourse(tenantId: string, studentId: string, courseId: string): Promise<Enrollment | null> {
    return (
      this.all().find((e) => e.tenantId === tenantId && e.studentId === studentId && e.courseId === courseId && e.status === 'active') ??
      null
    );
  }

  async findActiveStudentIdsInCourse(tenantId: string, courseId: string, studentIds: string[]): Promise<Set<string>> {
    return new Set(
      this.all()
        .filter((e) => e.tenantId === tenantId && e.courseId === courseId && e.status === 'active' && studentIds.includes(e.studentId))
        .map((e) => e.studentId)
    );
  }

  async findActiveByClassAndStudents(tenantId: string, classId: string, studentIds: string[]): Promise<Enrollment[]> {
    return this.all().filter(
      (e) => e.tenantId === tenantId && e.classId === classId && e.status === 'active' && studentIds.includes(e.studentId)
    );
  }

  async updateStatusByIds(ids: string[], status: EnrollmentStatus): Promise<void> {
    for (const id of ids) {
      const found = this.store.enrollments.get(id);
      if (found) this.store.enrollments.set(id, { ...found, status });
    }
  }

  async completeActiveByClass(tenantId: string, classId: string): Promise<void> {
    for (const e of this.all()) {
      if (e.tenantId === tenantId && e.classId === classId && e.status === 'active') {
        this.store.enrollments.set(e.id, { ...e, status: 'completed' });
      }
    }
  }

  async updateDates(id: string, changes: UpdateEnrollmentDatesRecord): Promise<void> {
    const found = this.store.enrollments.get(id);
    if (!found) return;
    this.store.enrollments.set(id, {
      ...found,
      startDate: changes.startDate !== undefined ? changes.startDate : found.startDate,
      endDate: changes.endDate !== undefined ? changes.endDate : found.endDate,
    });
  }

  async updateMentor(id: string, mentorId: string): Promise<void> {
    const found = this.store.enrollments.get(id);
    if (found) this.store.enrollments.set(id, { ...found, mentorId });
  }

  async countByMentor(tenantId: string, mentorId: string, status?: EnrollmentStatus): Promise<number> {
    return this.all().filter((e) => e.tenantId === tenantId && e.mentorId === mentorId && (status ? e.status === status : true)).length;
  }

  private countByStatus(filtered: Enrollment[]): Record<EnrollmentStatus, number> {
    const result: Record<EnrollmentStatus, number> = { active: 0, completed: 0, dropped: 0 };
    for (const e of filtered) result[e.status] += 1;
    return result;
  }

  async countByCourse(tenantId: string, courseId: string): Promise<Record<EnrollmentStatus, number>> {
    return this.countByStatus(this.all().filter((e) => e.tenantId === tenantId && e.courseId === courseId));
  }

  async countByClass(tenantId: string, classId: string): Promise<Record<EnrollmentStatus, number>> {
    return this.countByStatus(this.all().filter((e) => e.tenantId === tenantId && e.classId === classId));
  }

  async listIndividual(params: ListIndividualEnrollmentsParams): Promise<{ items: EnrollmentListItem[]; totalItems: number }> {
    const needle = params.search?.toLowerCase();
    const users = this.users();

    let all = this.all().filter((e) => e.tenantId === params.tenantId && e.classId === null);
    if (params.status) all = all.filter((e) => e.status === params.status);
    if (params.courseId) all = all.filter((e) => e.courseId === params.courseId);
    if (params.mentorId) all = all.filter((e) => e.mentorId === params.mentorId);
    if (needle) {
      all = all.filter((e) => {
        const student = users.find((u) => u.id === e.studentId);
        return !!student && (student.name.toLowerCase().includes(needle) || student.email.toLowerCase().includes(needle));
      });
    }
    all.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0) || b.id.localeCompare(a.id));

    const start = (params.page - 1) * params.limit;
    const items = all.slice(start, start + params.limit).map((e) => {
      const student = users.find((u) => u.id === e.studentId);
      return {
        id: e.id,
        studentId: e.studentId,
        studentName: student?.name ?? '',
        studentEmail: student?.email ?? '',
        courseId: e.courseId,
        courseName: e.courseId ? this.store.courses.get(e.courseId)?.name ?? null : null,
        mentorId: e.mentorId,
        mentorName: this.userName(e.mentorId),
        status: e.status,
        startDate: e.startDate,
        endDate: e.endDate,
        createdAt: e.createdAt,
      };
    });
    return { items, totalItems: all.length };
  }

  async listByStudent(tenantId: string, studentId: string): Promise<StudentLearningHistoryItem[]> {
    return this.all()
      .filter((e) => e.tenantId === tenantId && e.studentId === studentId)
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))
      .map((e) => ({
        enrollmentId: e.id,
        courseId: e.courseId,
        courseName: e.courseId ? this.store.courses.get(e.courseId)?.name ?? null : null,
        classId: e.classId,
        mentorName: this.userName(e.mentorId),
        status: e.status,
        startDate: e.startDate,
        endDate: e.endDate,
        completedLessons: this.store.completedLessons.get(e.id) ?? 0,
      }));
  }

  async listByClass(params: ListClassStudentsParams): Promise<{ items: ClassStudentRow[]; totalItems: number }> {
    const needle = params.search?.toLowerCase();
    const users = this.users();

    let all = this.all().filter((e) => e.tenantId === params.tenantId && e.classId === params.classId);
    if (params.status) all = all.filter((e) => e.status === params.status);
    const rows = all
      .map((e) => ({ e, student: users.find((u) => u.id === e.studentId) }))
      .filter((r): r is { e: Enrollment; student: NonNullable<typeof r.student> } => !!r.student)
      .filter((r) => !needle || r.student.name.toLowerCase().includes(needle) || r.student.email.toLowerCase().includes(needle))
      .sort((a, b) => a.student.name.localeCompare(b.student.name) || a.e.id.localeCompare(b.e.id));

    const start = (params.page - 1) * params.limit;
    return {
      items: rows.slice(start, start + params.limit).map(({ e, student }) => ({
        enrollmentId: e.id,
        studentId: e.studentId,
        studentName: student.name,
        studentEmail: student.email,
        status: e.status,
        startDate: e.startDate,
        endDate: e.endDate,
        completedLessons: this.store.completedLessons.get(e.id) ?? 0,
      })),
      totalItems: rows.length,
    };
  }

  async listByCourse(params: ListCourseEnrollmentsParams): Promise<{ items: CourseEnrollmentRow[]; totalItems: number }> {
    const needle = params.search?.toLowerCase();
    const users = this.users();

    const rows = this.all()
      .filter((e) => e.tenantId === params.tenantId && e.courseId === params.courseId)
      .filter((e) => (params.status ? e.status === params.status : true))
      .map((e) => ({ e, student: users.find((u) => u.id === e.studentId) }))
      .filter((r): r is { e: Enrollment; student: NonNullable<typeof r.student> } => !!r.student)
      .filter((r) => !needle || r.student.name.toLowerCase().includes(needle) || r.student.email.toLowerCase().includes(needle))
      .sort((a, b) => (b.e.createdAt?.getTime() ?? 0) - (a.e.createdAt?.getTime() ?? 0) || b.e.id.localeCompare(a.e.id));

    const start = (params.page - 1) * params.limit;
    return {
      items: rows.slice(start, start + params.limit).map(({ e, student }) => ({
        enrollmentId: e.id,
        studentId: e.studentId,
        studentName: student.name,
        studentEmail: student.email,
        mentorId: e.mentorId,
        mentorName: this.userName(e.mentorId),
        classId: e.classId,
        className: e.classId ? this.store.classes.get(e.classId)?.name ?? null : null,
        status: e.status,
        startDate: e.startDate,
        endDate: e.endDate,
        completedLessons: this.store.completedLessons.get(e.id) ?? 0,
      })),
      totalItems: rows.length,
    };
  }

  async findRecord(tenantId: string, id: string): Promise<EnrollmentRecord | null> {
    const e = this.store.enrollments.get(id);
    if (!e || e.tenantId !== tenantId) return null;
    const student = this.users().find((u) => u.id === e.studentId);
    if (!student) return null;
    const course = e.courseId ? this.store.courses.get(e.courseId) : undefined;
    return {
      id: e.id,
      tenantId: e.tenantId,
      studentId: e.studentId,
      studentName: student.name,
      studentEmail: student.email,
      courseId: e.courseId,
      courseName: course?.name ?? null,
      strapiCourseId: course?.strapiCourseId ?? null,
      classId: e.classId,
      className: e.classId ? this.store.classes.get(e.classId)?.name ?? null : null,
      mentorId: e.mentorId,
      mentorName: this.userName(e.mentorId),
      status: e.status,
      startDate: e.startDate,
      endDate: e.endDate,
      createdAt: e.createdAt,
      completedLessons: this.store.completedLessons.get(e.id) ?? 0,
    };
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
<<<<<<< HEAD
=======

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
    if (params.userId) all = all.filter((log) => log.userId === params.userId);
    if (params.role) all = all.filter((log) => log.role === params.role);
    if (params.status) all = all.filter((log) => log.status === params.status);

    all.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const start = (params.page - 1) * params.limit;
    return { items: all.slice(start, start + params.limit), totalItems: all.length };
  }
}
>>>>>>> development
