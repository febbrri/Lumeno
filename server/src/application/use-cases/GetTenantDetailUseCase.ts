import { AppError } from '@/domain/errors';
import { QUOTA_FEATURE_CODES } from '@/domain/quotas';
import { UNLIMITED_QUANTITY } from '@/domain/entitlements';
import type { QuotaFeatureCode } from '@/domain/quotas';
import type { TenantDetail, TenantQuotaUsage } from '@/domain/tenantDetail';
import type { EntitlementCheckResult } from '@/domain/entitlements';

const MB_PER_GB = 1024;

interface TenantReader {
  findById(id: string): Promise<import('@/domain/tenants').Tenant | null>;
}

interface AdminReader {
  findAdminByTenantId(tenantId: string): Promise<{ id: string; name: string; email: string } | null>;
  countStaffByTenant(tenantId: string): Promise<number>;
}

interface SubscriptionReader {
  findSubscriptionByTenantId(tenantId: string): Promise<import('@/domain/entitlements').Subscription | null>;
  findPlanById(planId: string): Promise<import('@/domain/entitlements').Plan | null>;
}

interface QuotaChecker {
  check(tenantId: string, featureCode: string): Promise<EntitlementCheckResult>;
}

interface CourseCounter {
  countByTenant(tenantId: string): Promise<number>;
}

interface EnrollmentCounter {
  countActiveByTenant(tenantId: string): Promise<number>;
}

export interface GetTenantDetailDependencies {
  tenantRepository: TenantReader;
  userRepository: AdminReader;
  entitlementRepository: SubscriptionReader;
  entitlementService: QuotaChecker;
  courseRepository: CourseCounter;
  enrollmentRepository: EnrollmentCounter;
}

const QUOTA_META: Array<{ featureCode: QuotaFeatureCode; label: string; unit: string }> = [
  { featureCode: QUOTA_FEATURE_CODES.MAX_ACTIVE_STUDENTS, label: 'Siswa aktif', unit: 'siswa' },
  { featureCode: QUOTA_FEATURE_CODES.MAX_COURSES, label: 'Course', unit: 'course' },
  { featureCode: QUOTA_FEATURE_CODES.MAX_ADMIN_ROLES, label: 'Akun admin & teacher', unit: 'akun' },
  { featureCode: QUOTA_FEATURE_CODES.STORAGE_LIMIT_GB, label: 'Storage', unit: 'GB' },
];

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export class GetTenantDetailUseCase {
  constructor(private deps: GetTenantDetailDependencies) {}

  async execute(tenantId: string): Promise<TenantDetail> {
    const tenant = await this.deps.tenantRepository.findById(tenantId);
    if (!tenant) {
      throw new AppError('Tenant tidak ditemukan', 404);
    }

    const [admin, subscription, usage] = await Promise.all([
      this.deps.userRepository.findAdminByTenantId(tenantId),
      this.deps.entitlementRepository.findSubscriptionByTenantId(tenantId),
      this.loadUsage(tenantId, tenant.storageUsedMb),
    ]);

    const plan = subscription ? await this.deps.entitlementRepository.findPlanById(subscription.planId) : null;

    const quotas = await Promise.all(
      QUOTA_META.map((meta) => this.buildQuota(tenantId, meta.featureCode, meta.label, meta.unit, usage[meta.featureCode]))
    );

    return {
      tenant,
      admin: admin ? { id: admin.id, name: admin.name, email: admin.email } : null,
      subscription: subscription
        ? {
            id: subscription.id,
            planId: subscription.planId,
            planName: plan?.name ?? null,
            status: subscription.status,
            priceSnapshot: subscription.priceSnapshot ?? null,
            billingCycleSnapshot: subscription.billingCycleSnapshot ?? null,
            startDate: subscription.startDate,
            endDate: subscription.endDate,
          }
        : null,
      quotas,
    };
  }

  private async loadUsage(tenantId: string, storageUsedMb: number): Promise<Record<QuotaFeatureCode, number>> {
    const [students, courses, staff] = await Promise.all([
      this.deps.enrollmentRepository.countActiveByTenant(tenantId),
      this.deps.courseRepository.countByTenant(tenantId),
      this.deps.userRepository.countStaffByTenant(tenantId),
    ]);

    return {
      [QUOTA_FEATURE_CODES.MAX_ACTIVE_STUDENTS]: students,
      [QUOTA_FEATURE_CODES.MAX_COURSES]: courses,
      [QUOTA_FEATURE_CODES.MAX_ADMIN_ROLES]: staff,
      [QUOTA_FEATURE_CODES.STORAGE_LIMIT_GB]: roundTo(storageUsedMb / MB_PER_GB, 2),
    };
  }

  private async buildQuota(
    tenantId: string,
    featureCode: QuotaFeatureCode,
    label: string,
    unit: string,
    used: number
  ): Promise<TenantQuotaUsage> {
    let result: EntitlementCheckResult | null = null;
    try {
      result = await this.deps.entitlementService.check(tenantId, featureCode);
    } catch (error) {
      if (!(error instanceof AppError) || error.statusCode !== 404) throw error;
    }

    const value = result?.value;
    const configured = typeof value === 'number';
    const unlimited = configured && value === UNLIMITED_QUANTITY;
    const limit = configured && !unlimited ? value : null;

    return {
      featureCode,
      label,
      unit,
      used,
      limit,
      unlimited,
      configured,
      percentUsed: limit !== null && limit > 0 ? roundTo((used / limit) * 100, 1) : null,
      source: result?.source ?? 'none',
    };
  }
}
