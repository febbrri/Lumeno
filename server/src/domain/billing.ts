import type { Plan, SubscriptionStatus } from '@/domain/entitlements';

export interface PlanSnapshot {
  priceSnapshot: number;
  billingCycleSnapshot: string;
}

export interface BillingTerms {
  price: number;
  billingCycle: string;
}

export interface ActiveSubscriptionBilling {
  subscriptionId: string;
  planPrice: number;
  priceSnapshot: number | null;
}

export interface SubscriptionRenewal {
  subscriptionId: string;
  endDate: Date;
  status: SubscriptionStatus;
}

interface SnapshotFields {
  priceSnapshot?: number | null | undefined;
  billingCycleSnapshot?: string | null | undefined;
}

export function snapshotFromPlan(plan: Pick<Plan, 'price' | 'billingCycle'>): PlanSnapshot {
  return { priceSnapshot: plan.price, billingCycleSnapshot: plan.billingCycle };
}

export function resolveBillingTerms(
  subscription: SnapshotFields,
  plan: Pick<Plan, 'price' | 'billingCycle'>
): BillingTerms {
  return {
    price: subscription.priceSnapshot ?? plan.price,
    billingCycle: subscription.billingCycleSnapshot ?? plan.billingCycle,
  };
}

export function isYearlyCycle(billingCycle: string | null | undefined): boolean {
  return billingCycle?.trim().toLowerCase() === 'yearly';
}

export function monthlyRecurringAmount(terms: BillingTerms): number {
  return isYearlyCycle(terms.billingCycle) ? terms.price / 12 : terms.price;
}

export function addMonths(from: Date, months: number): Date {
  const result = new Date(from);
  const day = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const lastDayOfMonth = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, lastDayOfMonth));
  return result;
}

export function addBillingCycle(from: Date, billingCycle: string): Date {
  return addMonths(from, isYearlyCycle(billingCycle) ? 12 : 1);
}

export function computeRenewalEndDate(
  currentEndDate: Date,
  billingCycle: string,
  now: Date = new Date()
): Date {
  const base = currentEndDate.getTime() > now.getTime() ? currentEndDate : now;
  return addBillingCycle(base, billingCycle);
}
