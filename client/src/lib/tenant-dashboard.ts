import { fetchApi } from '@/lib/api';

export interface TenantDashboardStats {
  activeStudents: number;
  activeEnrollments: number;
  ongoingClasses: number;
  activeMentors: number;
  totalCourses: number;
}

export interface TenantIdentity {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  status: 'ACTIVE' | 'SUSPENDED';
  createdAt: string | null;
}

export interface TenantDashboardData {
  stats: TenantDashboardStats;
  tenant: TenantIdentity;
}

export type ActivityKind = 'student' | 'class' | 'mentor' | 'enrollment' | 'profile';

export interface TenantActivity {
  id: string;
  title: string;
  time: string;
  kind: ActivityKind;
}

export const LATEST_ACTIVITIES: TenantActivity[] = [
  { id: 'a1', kind: 'student', title: 'Ahmad Fauzan was added as a Student', time: '10 minutes ago' },
  { id: 'a2', kind: 'class', title: 'Web Development Intensive Batch 04 was created', time: '45 minutes ago' },
  { id: 'a3', kind: 'mentor', title: 'Sarah Jenkins was assigned as Lead Mentor', time: '2 hours ago' },
  { id: 'a4', kind: 'enrollment', title: 'Private Mentorship enrollment confirmed for Budi Santoso', time: '4 hours ago' },
  { id: 'a5', kind: 'profile', title: 'Institution profile information was updated', time: 'Yesterday' },
];

const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Admin',
  tenant_admin: 'Admin Tenant',
  curriculum: 'Curriculum',
  teacher: 'Mentor',
  student: 'Student',
};

export async function fetchTenantDashboard(tenantId: string, signal?: AbortSignal): Promise<TenantDashboardData> {
  const [dashboard, detail] = await Promise.all([
    fetchApi(`/tenants/${tenantId}/dashboard`, { signal }),
    fetchApi(`/tenants/${tenantId}/detail`, { signal }),
  ]);

  return { stats: dashboard.data, tenant: detail.data.tenant };
}

export function getGreeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function getFirstName(name: string | undefined | null): string {
  return name?.trim().split(/\s+/)[0] ?? '';
}

export function getInitials(name: string | undefined | null): string {
  const parts = name?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (parts.length === 0) return 'A';
  const first = parts[0]?.charAt(0) ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.charAt(0) ?? '') : '';
  return (first + last).toUpperCase();
}

export function formatRoleLabel(role: string | undefined | null): string {
  return (role && ROLE_LABELS[role]) || 'Admin Tenant';
}

export function formatJoinedDate(value: string | null | undefined): string {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

export function formatShortId(id: string | undefined | null): string {
  return id ? id.slice(0, 8).toUpperCase() : '-';
}

export function formatCount(value: number | undefined | null): string {
  return typeof value === 'number' ? value.toLocaleString('en-US') : '-';
}
