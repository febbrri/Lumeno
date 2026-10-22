import { AppError } from '@/domain/errors';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import type { PlanWithFeatures, UpdatePlanInput } from '@/domain/entitlements';

export class UpdatePlanUseCase {
  constructor(private entitlementRepository: EntitlementRepository) {}

  async execute(planId: string, input: UpdatePlanInput): Promise<PlanWithFeatures> {
    const plan = await this.entitlementRepository.findPlanById(planId);
    if (!plan) {
      throw new AppError('Plan tidak ditemukan', 404);
    }

    if (input.name !== undefined) {
      const duplicate = await this.entitlementRepository.findPlanByName(input.name, planId);
      if (duplicate) {
        throw new AppError(`Plan dengan nama "${input.name}" sudah ada`, 409);
      }
    }

    const updated = await this.entitlementRepository.updatePlan(planId, input);
    const features = await this.entitlementRepository.listPlanFeatures(planId);
    return { ...updated, features };
  }
}
