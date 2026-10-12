import { AppError } from '@/domain/errors';

export const FEATURE_TYPE_VALUES = ['boolean', 'quantity', 'custom'] as const;
export type FeatureType = (typeof FEATURE_TYPE_VALUES)[number];

export const SUBSCRIPTION_STATUS_VALUES = ['active', 'past_due', 'canceled', 'trial'] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUS_VALUES)[number];

export const PLAN_STATUS_VALUES = ['active', 'inactive', 'archived'] as const;
export type PlanStatus = (typeof PLAN_STATUS_VALUES)[number];

export const BILLING_CYCLE_VALUES = ['monthly', 'yearly'] as const;
export type BillingCycle = (typeof BILLING_CYCLE_VALUES)[number];

export type FeatureValue = boolean | number | string;

export const UNLIMITED_QUANTITY = -1;

export interface Feature {
  id: string;
  code: string;
  name: string;
  description: string | null;
  type: FeatureType;
}

export interface CreateFeatureInput {
  code: string;
  name: string;
  description?: string | null | undefined;
  type: FeatureType;
}

export interface Plan {
  id: string;
  name: string;
  price: number;
  billingCycle: string;
  description: string | null;
  status: PlanStatus;
  createdAt: Date | null;
}

export interface CreatePlanInput {
  name: string;
  price: number;
  billingCycle: string;
  description?: string | null | undefined;
}

export interface UpdatePlanInput {
  name?: string | undefined;
  price?: number | undefined;
  billingCycle?: string | undefined;
  description?: string | null | undefined;
}

export interface ListPlansParams {
  status?: PlanStatus | undefined;
}

export interface PlanFeatureItem {
  featureId: string;
  featureCode: string;
  featureName: string;
  featureType: FeatureType;
  value: FeatureValue;
}

export interface PlanWithFeatures extends Plan {
  features: PlanFeatureItem[];
}

export interface Subscription {
  id: string;
  tenantId: string;
  planId: string;
  status: SubscriptionStatus;
  priceSnapshot?: number | null;
  billingCycleSnapshot?: string | null;
  startDate: Date;
  endDate: Date;
  createdAt: Date | null;
}

export interface CreateSubscriptionInput {
  tenantId: string;
  planId: string;
  status?: SubscriptionStatus | undefined;
  priceSnapshot?: number | null | undefined;
  billingCycleSnapshot?: string | null | undefined;
  startDate?: Date | undefined;
  endDate?: Date | undefined;
}

export interface SubscriptionOverrideItem {
  featureId: string;
  featureCode: string;
  featureName: string;
  featureType: FeatureType;
  value: FeatureValue;
}

export interface SubscriptionDetail extends Subscription {
  planName: string;
  overrides: SubscriptionOverrideItem[];
}

export type EntitlementSource = 'override' | 'plan' | 'none';

export interface EntitlementCheckResult {
  featureCode: string;
  hasFeature: boolean;
  value: FeatureValue | null;
  source: EntitlementSource;
}

export function assertPlanAssignable(plan: Plan): void {
  if (plan.status !== 'active') {
    throw new AppError(`Plan "${plan.name}" berstatus ${plan.status} dan tidak bisa dipakai untuk tenant`, 409);
  }
}

export function validateFeatureValueForType(type: FeatureType, value: FeatureValue): void {
  if (type === 'boolean' && typeof value !== 'boolean') {
    throw new AppError('Value untuk feature bertipe boolean harus true atau false', 400);
  }

  if (type === 'quantity') {
    const isValidNonNegative = typeof value === 'number' && Number.isInteger(value) && value >= 0;
    const isUnlimitedSentinel = value === UNLIMITED_QUANTITY;
    if (!isValidNonNegative && !isUnlimitedSentinel) {
      throw new AppError(
        `Value untuk feature bertipe quantity harus berupa bilangan bulat >= 0, atau ${UNLIMITED_QUANTITY} untuk unlimited`,
        400
      );
    }
  }

  if (type === 'custom' && (typeof value !== 'string' || value.trim().length === 0)) {
    throw new AppError('Value untuk feature bertipe custom harus berupa teks dan tidak boleh kosong', 400);
  }
}

export function serializeFeatureValue(type: FeatureType, value: FeatureValue): string {
  validateFeatureValueForType(type, value);
  return String(value);
}

export function parseFeatureValue(type: FeatureType, rawValue: string): FeatureValue {
  switch (type) {
    case 'boolean':
      return rawValue === 'true';
    case 'quantity':
      return Number(rawValue);
    case 'custom':
    default:
      return rawValue;
  }
}

export function isFeatureValueTruthy(type: FeatureType, value: FeatureValue): boolean {
  switch (type) {
    case 'boolean':
      return value === true;
    case 'quantity':
      return typeof value === 'number' && (value === UNLIMITED_QUANTITY || value > 0);
    case 'custom':
      return typeof value === 'string' && value.trim().length > 0;
  }
}
