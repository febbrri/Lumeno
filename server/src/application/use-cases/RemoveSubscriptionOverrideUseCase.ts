import { AppError } from '@/domain/errors';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';

export class RemoveSubscriptionOverrideUseCase {
  constructor(private entitlementRepository: EntitlementRepository) {}

  async execute(tenantId: string, featureCode: string): Promise<void> {
    const subscription = await this.entitlementRepository.findSubscriptionByTenantId(tenantId);
    if (!subscription) {
      throw new AppError('Tenant ini belum punya subscription', 404);
    }

    const feature = await this.entitlementRepository.findFeatureByCode(featureCode);
    if (!feature) {
      throw new AppError(`Feature dengan code "${featureCode}" tidak ditemukan`, 404);
    }

    await this.entitlementRepository.removeOverride(subscription.id, feature.id);
  }
}
