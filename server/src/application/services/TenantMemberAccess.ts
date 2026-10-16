import { AppError } from '@/domain/errors';

export interface MemberRecord {
  id: string;
  tenantId: string;
  role: string;
  status: 'active' | 'inactive';
}

export interface MemberFinder {
  findById(id: string): Promise<MemberRecord | null>;
}

export interface MemberLabels {
  notFound: string;
  inactive: string;
}

export const STUDENT_LABELS: MemberLabels = {
  notFound: 'Murid tidak ditemukan di tenant ini',
  inactive: 'Akun murid ini nonaktif, aktifkan dulu sebelum didaftarkan',
};

export const MENTOR_LABELS: MemberLabels = {
  notFound: 'Mentor tidak ditemukan di tenant ini',
  inactive: 'Akun mentor ini nonaktif dan tidak bisa dipakai',
};

export function assertActiveMember(member: MemberRecord | null, tenantId: string, role: string, labels: MemberLabels): void {
  if (!member || member.tenantId !== tenantId || member.role !== role) {
    throw new AppError(labels.notFound, 404);
  }
  if (member.status !== 'active') {
    throw new AppError(labels.inactive, 409);
  }
}

export async function requireActiveMember(
  finder: MemberFinder,
  tenantId: string,
  userId: string,
  role: string,
  labels: MemberLabels
): Promise<void> {
  assertActiveMember(await finder.findById(userId), tenantId, role, labels);
}
