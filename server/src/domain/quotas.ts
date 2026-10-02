export const QUOTA_FEATURE_CODES = {
  MAX_ACTIVE_STUDENTS: 'MAX_ACTIVE_STUDENTS',
  MAX_COURSES: 'MAX_COURSES',
  MAX_ADMIN_ROLES: 'MAX_ADMIN_ROLES',
  STORAGE_LIMIT_GB: 'STORAGE_LIMIT_GB',
} as const;

export type QuotaFeatureCode = (typeof QUOTA_FEATURE_CODES)[keyof typeof QUOTA_FEATURE_CODES];

export interface QuotaCheckResult {
  allowed: boolean;
  limit: number | null;
  projectedUsage: number;
  unlimited: boolean;
}
