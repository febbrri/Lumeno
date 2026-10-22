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
    const duplicate = await this.entitlementRepository.findPlanByName(input.name);
    if (duplicate) {
      throw new AppError(`Plan dengan nama "${input.name}" sudah ada`, 409);
    }

    const resolved: Array<{ featureId: string; value: string }> = [];
    for (const item of input.features ?? []) {
      const feature = await this.entitlementRepository.findFeatureByCode(item.featureCode);
      if (!feature) {
        throw new AppError(`Feature dengan code "${item.featureCode}" tidak ditemukan`, 404);
      }
      resolved.push({ featureId: feature.id, value: serializeFeatureValue(feature.type, item.value) });
    }

    const plan = await this.entitlementRepository.createPlan({
      name: input.name,
      price: input.price,
      billingCycle: input.billingCycle,
      description: input.description,
    });

    for (const item of resolved) {
      await this.entitlementRepository.setPlanFeature(plan.id, item.featureId, item.value);
    }

    const features = await this.entitlementRepository.listPlanFeatures(plan.id);
    return { ...plan, features };
  }
}
