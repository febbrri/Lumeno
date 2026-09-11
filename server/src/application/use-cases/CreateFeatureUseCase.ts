import { AppError } from '@/domain/errors';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import type { CreateFeatureInput, Feature } from '@/domain/entitlements';

export class CreateFeatureUseCase {
  constructor(private entitlementRepository: EntitlementRepository) {}

  async execute(input: CreateFeatureInput): Promise<Feature> {
    const existing = await this.entitlementRepository.findFeatureByCode(input.code);
    if (existing) {
      throw new AppError(`Feature dengan code "${input.code}" sudah terdaftar`, 409);
    }

    return this.entitlementRepository.createFeature(input);
  }
}
