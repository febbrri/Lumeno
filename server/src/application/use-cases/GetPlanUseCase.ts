import { AppError } from '@/domain/errors';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import type { PlanWithFeatures } from '@/domain/entitlements';

export class GetPlanUseCase {
  constructor(private entitlementRepository: EntitlementRepository) {}

  async execute(planId: string): Promise<PlanWithFeatures> {
    const plan = await this.entitlementRepository.findPlanById(planId);
    if (!plan) {
      throw new AppError('Plan tidak ditemukan', 404);
    }

    const features = await this.entitlementRepository.listPlanFeatures(planId);
    return { ...plan, features };
  }
}
