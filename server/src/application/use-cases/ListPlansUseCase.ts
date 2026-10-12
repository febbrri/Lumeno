import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import type { ListPlansParams, PlanWithFeatures } from '@/domain/entitlements';

export class ListPlansUseCase {
  constructor(private entitlementRepository: EntitlementRepository) {}

  async execute(params: ListPlansParams = {}): Promise<PlanWithFeatures[]> {
    const plans = await this.entitlementRepository.listPlans(params);

    return Promise.all(
      plans.map(async (plan) => ({
        ...plan,
        features: await this.entitlementRepository.listPlanFeatures(plan.id),
      }))
    );
  }
}
