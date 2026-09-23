/**
 * Kategori A: Limitasi & Kuota (tipe: quantity).
 * Code ini HARUS sama persis dengan kolom `features.code` di database
 * (lihat seed.ts bagian "Kategori A - Limitasi & Kuota").
 */
export const QUOTA_FEATURE_CODES = {
  MAX_ACTIVE_STUDENTS: 'MAX_ACTIVE_STUDENTS',
  MAX_COURSES: 'MAX_COURSES',
  MAX_ADMIN_ROLES: 'MAX_ADMIN_ROLES',
  STORAGE_LIMIT_GB: 'STORAGE_LIMIT_GB',
} as const;

export type QuotaFeatureCode = (typeof QUOTA_FEATURE_CODES)[keyof typeof QUOTA_FEATURE_CODES];

export interface QuotaCheckResult {
  allowed: boolean;
  /** null kalau unlimited (value -1 di plan/override) */
  limit: number | null;
  /** usage yang mau dicek (biasanya "usage sekarang + 1" atau proyeksi setelah aksi) */
  projectedUsage: number;
  unlimited: boolean;
}
