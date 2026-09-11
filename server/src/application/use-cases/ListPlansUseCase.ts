import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import type { Plan } from '@/domain/entitlements';

export class ListPlansUseCase {
  constructor(private entitlementRepository: EntitlementRepository) {}

  async execute(): Promise<Plan[]> {
    return this.entitlementRepository.listPlans();
  }
}
