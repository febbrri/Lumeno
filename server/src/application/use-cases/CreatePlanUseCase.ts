import { AppError } from '@/domain/errors';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { serializeFeatureValue } from '@/domain/entitlements';
import type { CreatePlanInput, PlanWithFeatures, FeatureValue } from '@/domain/entitlements';

export interface CreatePlanWithFeaturesInput extends CreatePlanInput {
  features?: Array<{ featureCode: string; value: FeatureValue }> | undefined;
}





export class CreatePlanUseCase {
  constructor(private entitlementRepository: EntitlementRepository) {}

  async execute(input: CreatePlanWithFeaturesInput): Promise<PlanWithFeatures> {
    const plan = await this.entitlementRepository.createPlan(input);

    for (const item of input.features ?? []) {
      const feature = await this.entitlementRepository.findFeatureByCode(item.featureCode);
      if (!feature) {
        throw new AppError(`Feature dengan code "${item.featureCode}" tidak ditemukan`, 404);
      }

      const value = serializeFeatureValue(feature.type, item.value);
      await this.entitlementRepository.setPlanFeature(plan.id, feature.id, value);
    }

    const features = await this.entitlementRepository.listPlanFeatures(plan.id);
    return { ...plan, features };
  }
}
