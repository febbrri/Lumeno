import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { AppError } from '@/domain/errors';
import { parseFeatureValue, isFeatureValueTruthy, UNLIMITED_QUANTITY } from '@/domain/entitlements';
import type { FeatureValue, EntitlementCheckResult } from '@/domain/entitlements';
import type { QuotaCheckResult } from '@/domain/quotas';
import { entitlementCache } from '@/infrastructure/redis/entitlementCache';
import type { EntitlementCheckCache } from '@/infrastructure/redis/entitlementCache';

export class EntitlementService {
  constructor(
    private entitlementRepository: EntitlementRepository,
    private cache: EntitlementCheckCache = entitlementCache
  ) {}

  async check(tenantId: string, featureCode: string): Promise<EntitlementCheckResult> {
    // lookup() harus dipanggil SEBELUM DB dibaca: dia mengunci versi cache yang berlaku (lihat EntitlementCache).
    const { hit, slot } = await this.cache.lookup(tenantId, featureCode);
    if (hit) return hit;

    const result = await this.resolve(tenantId, featureCode);
    await this.cache.store(slot, result);
    return result;
  }

  private async resolve(tenantId: string, featureCode: string): Promise<EntitlementCheckResult> {
    const feature = await this.entitlementRepository.findFeatureByCode(featureCode);
    if (!feature) {
      throw new AppError(`Feature dengan code "${featureCode}" tidak ditemukan`, 404);
    }

    const subscription = await this.entitlementRepository.findSubscriptionByTenantId(tenantId);
    if (!subscription) {
      return { featureCode, hasFeature: false, value: null, source: 'none' };
    }

    const overrideRaw = await this.entitlementRepository.findOverrideValue(subscription.id, feature.id);
    if (overrideRaw !== null) {
      const value = parseFeatureValue(feature.type, overrideRaw);
      return { featureCode, hasFeature: isFeatureValueTruthy(feature.type, value), value, source: 'override' };
    }

    const planRaw = await this.entitlementRepository.getPlanFeatureValue(subscription.planId, feature.id);
    if (planRaw === null) {
      return { featureCode, hasFeature: false, value: null, source: 'none' };
    }

    const value = parseFeatureValue(feature.type, planRaw);
    return { featureCode, hasFeature: isFeatureValueTruthy(feature.type, value), value, source: 'plan' };
  }

  async hasFeature(tenantId: string, featureCode: string): Promise<boolean> {
    const result = await this.check(tenantId, featureCode);
    return result.hasFeature;
  }

  async getFeatureValue(tenantId: string, featureCode: string): Promise<FeatureValue | null> {
    const result = await this.check(tenantId, featureCode);
    return result.value;
  }

  /**
   * Cek kuota numerik (Kategori A: Limitasi & Kuota).
   * `projectedUsage` adalah angka yang mau divalidasi terhadap limit -
   * biasanya "jumlah sekarang + 1" untuk aksi create, atau proyeksi total
   * setelah aksi (mis. storage) untuk kasus akumulatif.
   * Limit -1 di plan/override dianggap unlimited.
   */
  async checkQuota(tenantId: string, featureCode: string, projectedUsage: number): Promise<QuotaCheckResult> {
    const result = await this.check(tenantId, featureCode);

    if (result.value === null || typeof result.value !== 'number') {
      // Tenant belum punya subscription/plan yang nyertain quota ini -> paling aman, tolak.
      return { allowed: false, limit: 0, projectedUsage, unlimited: false };
    }

    if (result.value === UNLIMITED_QUANTITY) {
      return { allowed: true, limit: null, projectedUsage, unlimited: true };
    }

    return {
      allowed: projectedUsage <= result.value,
      limit: result.value,
      projectedUsage,
      unlimited: false,
    };
  }

  /** Sama seperti checkQuota, tapi langsung throw AppError (403) kalau kuota kelampauan. */
  async assertWithinQuota(
    tenantId: string,
    featureCode: string,
    projectedUsage: number,
    itemLabel: string
  ): Promise<void> {
    const quota = await this.checkQuota(tenantId, featureCode, projectedUsage);

    if (!quota.allowed) {
      const message =
        quota.limit === 0
          ? `Tenant ini belum punya kuota "${featureCode}" pada plan-nya saat ini`
          : `Kuota ${itemLabel} sudah mencapai batas maksimal (${quota.limit}). Upgrade plan untuk menambah kuota.`;
      throw new AppError(message, 403);
    }
  }
}
