import { AppError } from '@/domain/errors';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { snapshotFromPlan } from '@/domain/billing';
import { assertPlanAssignable } from '@/domain/entitlements';
import type { Subscription } from '@/domain/entitlements';

export class UpdateSubscriptionPlanUseCase {
  constructor(private entitlementRepository: EntitlementRepository) {}

  async execute(tenantId: string, planId: string): Promise<Subscription> {
    const subscription = await this.entitlementRepository.findSubscriptionByTenantId(tenantId);
    if (!subscription) {
      throw new AppError('Tenant ini belum punya subscription', 404);
    }

    const plan = await this.entitlementRepository.findPlanById(planId);
    if (!plan) {
      throw new AppError('Plan tidak ditemukan', 404);
    }
    assertPlanAssignable(plan);

    return this.entitlementRepository.updateSubscriptionPlan(tenantId, planId, snapshotFromPlan(plan));
  }
}
