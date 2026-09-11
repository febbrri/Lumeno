import { AppError } from '@/domain/errors';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import type { Subscription, SubscriptionStatus } from '@/domain/entitlements';

export class UpdateSubscriptionStatusUseCase {
  constructor(private entitlementRepository: EntitlementRepository) {}

  async execute(tenantId: string, status: SubscriptionStatus): Promise<Subscription> {
    const subscription = await this.entitlementRepository.findSubscriptionByTenantId(tenantId);
    if (!subscription) {
      throw new AppError('Tenant ini belum punya subscription', 404);
    }

    return this.entitlementRepository.updateSubscriptionStatus(tenantId, status);
  }
}
