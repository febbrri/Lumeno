import { AppError } from '@/domain/errors';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { serializeFeatureValue } from '@/domain/entitlements';
import type { PlanFeatureItem, FeatureValue } from '@/domain/entitlements';

export interface SetPlanFeatureInput {
  planId: string;
  featureCode: string;
  value: FeatureValue;
}




export class SetPlanFeatureUseCase {
  constructor(private entitlementRepository: EntitlementRepository) {}

  async execute(input: SetPlanFeatureInput): Promise<PlanFeatureItem> {
    const plan = await this.entitlementRepository.findPlanById(input.planId);
    if (!plan) {
      throw new AppError('Plan tidak ditemukan', 404);
    }

    const feature = await this.entitlementRepository.findFeatureByCode(input.featureCode);
    if (!feature) {
      throw new AppError(`Feature dengan code "${input.featureCode}" tidak ditemukan`, 404);
    }

    const serialized = serializeFeatureValue(feature.type, input.value);
    await this.entitlementRepository.setPlanFeature(plan.id, feature.id, serialized);

    return {
      featureId: feature.id,
      featureCode: feature.code,
      featureName: feature.name,
      featureType: feature.type,
      value: input.value,
    };
  }
}
