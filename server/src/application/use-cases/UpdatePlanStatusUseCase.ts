import { AppError } from '@/domain/errors';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import type { Plan, PlanStatus } from '@/domain/entitlements';

export class UpdatePlanStatusUseCase {
  constructor(private entitlementRepository: EntitlementRepository) {}

  async execute(planId: string, status: PlanStatus): Promise<Plan> {
    const plan = await this.entitlementRepository.findPlanById(planId);
    if (!plan) {
      throw new AppError('Plan tidak ditemukan', 404);
    }

    return this.entitlementRepository.updatePlanStatus(planId, status);
  }
}
