import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import type { Feature } from '@/domain/entitlements';

export class ListFeaturesUseCase {
  constructor(private entitlementRepository: EntitlementRepository) {}

  async execute(): Promise<Feature[]> {
    return this.entitlementRepository.listFeatures();
  }
}
