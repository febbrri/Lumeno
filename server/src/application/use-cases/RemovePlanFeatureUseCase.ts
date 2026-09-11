import { AppError } from '@/domain/errors';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';

export class RemovePlanFeatureUseCase {
  constructor(private entitlementRepository: EntitlementRepository) {}

  async execute(planId: string, featureCode: string): Promise<void> {
    const plan = await this.entitlementRepository.findPlanById(planId);
    if (!plan) {
      throw new AppError('Plan tidak ditemukan', 404);
    }

    const feature = await this.entitlementRepository.findFeatureByCode(featureCode);
    if (!feature) {
      throw new AppError(`Feature dengan code "${featureCode}" tidak ditemukan`, 404);
    }

    await this.entitlementRepository.removePlanFeature(planId, feature.id);
  }
}
