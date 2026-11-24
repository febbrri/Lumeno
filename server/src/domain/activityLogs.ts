import type { UserRole } from '@/domain/users';

export const ACTIVITY_STATUS_VALUES = ['success', 'failed', 'error'] as const;
export type ActivityStatus = (typeof ACTIVITY_STATUS_VALUES)[number];

export interface ActivityActor {
  id: string | null;
  name: string | null;
  email: string | null;
  role: UserRole | null;
  tenantId: string | null;
}

export interface ActivityLog {
  id: string;
  tenantId: string | null;
  tenantName: string | null;
  tenantSlug: string | null;
  userId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  role: UserRole | null;
  action: string;
  method: string;
  path: string;
  statusCode: number;
  status: ActivityStatus;
  message: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
}

export interface CreateActivityLogInput {
  tenantId: string | null;
  userId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  role: UserRole | null;
  action: string;
  method: string;
  path: string;
  statusCode: number;
  status: ActivityStatus;
  message: string | null;
  ipAddress: string | null;
  userAgent: string | null;
}

export interface ListActivityLogsParams {
  tenantId?: string | undefined;
  userId?: string | undefined;
  role?: UserRole | undefined;
  status?: ActivityStatus | undefined;
  page: number;
  limit: number;
}

interface ActionRule {
  method: string;
  pattern: RegExp;
  action: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TENANT_PATH_PATTERN = /^\/api\/(?:tenants|subscriptions)\/([^/]+)/i;
const UUID_SEGMENT_PATTERN = /\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=\/|$)/gi;
const MAX_ACTION_LENGTH = 100;

const ACTION_RULES: ActionRule[] = [
  { method: 'POST', pattern: /^\/api\/auth\/login$/, action: 'auth.login' },
  { method: 'POST', pattern: /^\/api\/auth\/forgot-password$/, action: 'auth.forgot_password' },
  { method: 'POST', pattern: /^\/api\/auth\/verify-otp$/, action: 'auth.verify_otp' },
  { method: 'POST', pattern: /^\/api\/auth\/reset-password$/, action: 'auth.reset_password' },
  { method: 'POST', pattern: /^\/api\/tenants$/, action: 'tenant.create' },
  { method: 'PATCH', pattern: /^\/api\/tenants\/[^/]+\/status$/, action: 'tenant.update_status' },
  { method: 'PATCH', pattern: /^\/api\/tenants\/[^/]+$/, action: 'tenant.update' },
  { method: 'POST', pattern: /^\/api\/subscriptions$/, action: 'subscription.create' },
  { method: 'PATCH', pattern: /^\/api\/subscriptions\/[^/]+\/plan$/, action: 'subscription.update_plan' },
  { method: 'PATCH', pattern: /^\/api\/subscriptions\/[^/]+\/status$/, action: 'subscription.update_status' },
  { method: 'PUT', pattern: /^\/api\/subscriptions\/[^/]+\/overrides\/[^/]+$/, action: 'subscription.set_override' },
  { method: 'DELETE', pattern: /^\/api\/subscriptions\/[^/]+\/overrides\/[^/]+$/, action: 'subscription.remove_override' },
  { method: 'POST', pattern: /^\/api\/plans$/, action: 'plan.create' },
  { method: 'PATCH', pattern: /^\/api\/plans\/[^/]+\/status$/, action: 'plan.update_status' },
  { method: 'PATCH', pattern: /^\/api\/plans\/[^/]+$/, action: 'plan.update' },
  { method: 'PUT', pattern: /^\/api\/plans\/[^/]+\/features\/[^/]+$/, action: 'plan.set_feature' },
  { method: 'DELETE', pattern: /^\/api\/plans\/[^/]+\/features\/[^/]+$/, action: 'plan.remove_feature' },
  { method: 'POST', pattern: /^\/api\/features$/, action: 'feature.create' },
  { method: 'POST', pattern: /^\/api\/invoices$/, action: 'invoice.create' },
  { method: 'PATCH', pattern: /^\/api\/invoices\/[^/]+\/mark-paid$/, action: 'invoice.mark_paid' },
  { method: 'POST', pattern: /^\/api\/uploads\/logo$/, action: 'upload.logo' },
  { method: 'PATCH', pattern: /^\/api\/profile$/, action: 'profile.update' },
  { method: 'PATCH', pattern: /^\/api\/profile\/password$/, action: 'profile.change_password' },
  { method: 'POST', pattern: /^\/api\/tenants\/[^/]+\/staff$/, action: 'tenant.add_staff' },
  { method: 'POST', pattern: /^\/api\/tenants\/[^/]+\/users$/, action: 'user.create' },
  { method: 'PATCH', pattern: /^\/api\/tenants\/[^/]+\/users\/[^/]+$/, action: 'user.update' },
  { method: 'PATCH', pattern: /^\/api\/tenants\/[^/]+\/users\/[^/]+\/status$/, action: 'user.update_status' },
  { method: 'POST', pattern: /^\/api\/tenants\/[^/]+\/users\/[^/]+\/reset-password$/, action: 'user.reset_password' },
  { method: 'POST', pattern: /^\/api\/tenants\/[^/]+\/enrollments$/, action: 'enrollment.create' },
  { method: 'PATCH', pattern: /^\/api\/tenants\/[^/]+\/enrollments\/[^/]+$/, action: 'enrollment.update_dates' },
  { method: 'POST', pattern: /^\/api\/tenants\/[^/]+\/enrollments\/[^/]+\/transfer-mentor$/, action: 'enrollment.transfer_mentor' },
  { method: 'PATCH', pattern: /^\/api\/tenants\/[^/]+\/enrollments\/[^/]+\/status$/, action: 'enrollment.update_status' },
  { method: 'POST', pattern: /^\/api\/tenants\/[^/]+\/courses$/, action: 'course.register' },
  { method: 'POST', pattern: /^\/api\/tenants\/[^/]+\/classes$/, action: 'class.create' },
  { method: 'PATCH', pattern: /^\/api\/tenants\/[^/]+\/classes\/[^/]+$/, action: 'class.update' },
  { method: 'POST', pattern: /^\/api\/tenants\/[^/]+\/classes\/[^/]+\/mentors$/, action: 'class.add_mentor' },
  { method: 'DELETE', pattern: /^\/api\/tenants\/[^/]+\/classes\/[^/]+\/mentors\/[^/]+$/, action: 'class.remove_mentor' },
  { method: 'POST', pattern: /^\/api\/tenants\/[^/]+\/classes\/[^/]+\/students\/bulk-enroll$/, action: 'class.bulk_enroll' },
  { method: 'POST', pattern: /^\/api\/tenants\/[^/]+\/classes\/[^/]+\/students\/bulk-kick$/, action: 'class.bulk_kick' },
  { method: 'POST', pattern: /^\/api\/tenants\/[^/]+\/classes\/[^/]+\/milestones$/, action: 'class.create_milestone' },
  { method: 'PUT', pattern: /^\/api\/tenants\/[^/]+\/classes\/[^/]+\/milestones\/order$/, action: 'class.reorder_milestones' },
  { method: 'PATCH', pattern: /^\/api\/tenants\/[^/]+\/classes\/[^/]+\/milestones\/[^/]+$/, action: 'class.update_milestone' },
  { method: 'DELETE', pattern: /^\/api\/tenants\/[^/]+\/classes\/[^/]+\/milestones\/[^/]+$/, action: 'class.delete_milestone' },
  { method: 'POST', pattern: /^\/api\/tenants\/[^/]+\/storage\/reserve$/, action: 'tenant.reserve_storage' },
  { method: 'POST', pattern: /^\/api\/enrollments$/, action: 'enrollment.create' },
  { method: 'POST', pattern: /^\/api\/courses$/, action: 'course.create' },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function resolveActivityStatus(statusCode: number): ActivityStatus {
  if (statusCode >= 500) return 'error';
  if (statusCode >= 400) return 'failed';
  return 'success';
}

function stripTrailingSlash(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
}

export function resolveActivityAction(method: string, path: string): { action: string; known: boolean } {
  const normalizedMethod = method.toUpperCase();
  const cleanPath = stripTrailingSlash(path);
  const rule = ACTION_RULES.find((item) => item.method === normalizedMethod && item.pattern.test(cleanPath));
  if (rule) {
    return { action: rule.action, known: true };
  }

  const genericPath = cleanPath.replace(UUID_SEGMENT_PATTERN, '/:id');
  return { action: `${normalizedMethod} ${genericPath}`.slice(0, MAX_ACTION_LENGTH), known: false };
}

export function extractTargetTenantId(path: string, body: unknown): string | null {
  const fromPath = TENANT_PATH_PATTERN.exec(stripTrailingSlash(path))?.[1];
  if (fromPath && UUID_PATTERN.test(fromPath)) {
    return fromPath;
  }

  if (isRecord(body) && typeof body.tenantId === 'string' && UUID_PATTERN.test(body.tenantId)) {
    return body.tenantId;
  }

  return null;
}

export function extractResponseTenantId(responseBody: unknown): string | null {
  if (!isRecord(responseBody) || !isRecord(responseBody.data)) return null;

  const { tenant, tenantId } = responseBody.data;
  if (isRecord(tenant) && typeof tenant.id === 'string' && UUID_PATTERN.test(tenant.id)) {
    return tenant.id;
  }

  if (typeof tenantId === 'string' && UUID_PATTERN.test(tenantId)) {
    return tenantId;
  }

  return null;
}

export function extractAuthEmail(action: string, body: unknown): string | null {
  if (!action.startsWith('auth.') || !isRecord(body)) return null;
  return typeof body.email === 'string' && body.email.length > 0 ? body.email.slice(0, 255) : null;
}
