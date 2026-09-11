import { AppError } from '@/domain/errors';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import type { SubscriptionOverrideItem } from '@/domain/entitlements';

export class ListSubscriptionOverridesUseCase {
  constructor(private entitlementRepository: EntitlementRepository) {}

  async execute(tenantId: string): Promise<SubscriptionOverrideItem[]> {
    const subscription = await this.entitlementRepository.findSubscriptionByTenantId(tenantId);
    if (!subscription) {
      throw new AppError('Tenant ini belum punya subscription', 404);
    }

    return this.entitlementRepository.listOverrides(subscription.id);
  }
}
