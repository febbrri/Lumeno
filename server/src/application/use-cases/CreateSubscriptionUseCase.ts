import { AppError } from '@/domain/errors';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { assertPlanAssignable } from '@/domain/entitlements';
import type { CreateSubscriptionInput, Subscription } from '@/domain/entitlements';

const CYCLE_DURATION_DAYS: Record<string, number> = {
  monthly: 30,
  yearly: 365,
};
const DEFAULT_CYCLE_DAYS = 30;

function computeEndDate(startDate: Date, billingCycle: string): Date {
  const days = CYCLE_DURATION_DAYS[billingCycle.trim().toLowerCase()] ?? DEFAULT_CYCLE_DAYS;
  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + days);
  return endDate;
}

export class CreateSubscriptionUseCase {
  constructor(
    private tenantRepository: TenantRepository,
    private entitlementRepository: EntitlementRepository
  ) {}

  async execute(input: CreateSubscriptionInput): Promise<Subscription> {
    const tenant = await this.tenantRepository.findById(input.tenantId);
    if (!tenant) {
      throw new AppError('Tenant tidak ditemukan', 404);
    }

    const plan = await this.entitlementRepository.findPlanById(input.planId);
    if (!plan) {
      throw new AppError('Plan tidak ditemukan', 404);
    }
    assertPlanAssignable(plan);

    const existing = await this.entitlementRepository.findSubscriptionByTenantId(input.tenantId);
    if (existing) {
      throw new AppError('Tenant ini udah punya subscription, gunakan endpoint update plan untuk menggantinya', 409);
    }

    const startDate = input.startDate ?? new Date();
    const endDate = input.endDate ?? computeEndDate(startDate, plan.billingCycle);

    return this.entitlementRepository.createSubscription({
      tenantId: input.tenantId,
      planId: input.planId,
      status: input.status ?? 'trial',
      priceSnapshot: input.priceSnapshot ?? plan.price,
      billingCycleSnapshot: input.billingCycleSnapshot ?? plan.billingCycle,
      startDate,
      endDate,
    });
  }
}
