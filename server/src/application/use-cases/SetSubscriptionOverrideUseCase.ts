import { AppError } from '@/domain/errors';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { serializeFeatureValue } from '@/domain/entitlements';
import type { SubscriptionOverrideItem, FeatureValue } from '@/domain/entitlements';

export interface SetSubscriptionOverrideInput {
  tenantId: string;
  featureCode: string;
  value: FeatureValue;
}





export class SetSubscriptionOverrideUseCase {
  constructor(private entitlementRepository: EntitlementRepository) {}

  async execute(input: SetSubscriptionOverrideInput): Promise<SubscriptionOverrideItem> {
    const subscription = await this.entitlementRepository.findSubscriptionByTenantId(input.tenantId);
    if (!subscription) {
      throw new AppError('Tenant ini belum punya subscription, gak bisa diberi override', 404);
    }

    const feature = await this.entitlementRepository.findFeatureByCode(input.featureCode);
    if (!feature) {
      throw new AppError(`Feature dengan code "${input.featureCode}" tidak ditemukan`, 404);
    }

    const serialized = serializeFeatureValue(feature.type, input.value);
    await this.entitlementRepository.setOverride(subscription.id, feature.id, serialized);

    return {
      featureId: feature.id,
      featureCode: feature.code,
      featureName: feature.name,
      featureType: feature.type,
      value: input.value,
    };
  }
}
