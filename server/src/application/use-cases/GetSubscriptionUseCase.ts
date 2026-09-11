import { AppError } from '@/domain/errors';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import type { SubscriptionDetail } from '@/domain/entitlements';

export class GetSubscriptionUseCase {
  constructor(private entitlementRepository: EntitlementRepository) {}

  async execute(tenantId: string): Promise<SubscriptionDetail> {
    const subscription = await this.entitlementRepository.findSubscriptionByTenantId(tenantId);
    if (!subscription) {
      throw new AppError('Tenant ini belum punya subscription', 404);
    }

    const plan = await this.entitlementRepository.findPlanById(subscription.planId);
    const overrides = await this.entitlementRepository.listOverrides(subscription.id);

    return {
      ...subscription,
      planName: plan?.name ?? '',
      overrides,
    };
  }
}
