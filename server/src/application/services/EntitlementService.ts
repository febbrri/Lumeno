import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { AppError } from '@/domain/errors';
import { parseFeatureValue, isFeatureValueTruthy } from '@/domain/entitlements';
import type { FeatureValue, EntitlementCheckResult } from '@/domain/entitlements';










export class EntitlementService {
  constructor(private entitlementRepository: EntitlementRepository) {}

  async check(tenantId: string, featureCode: string): Promise<EntitlementCheckResult> {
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
}
