import { AppError } from '@/domain/errors';
import type { EnrollmentRecord } from '@/domain/enrollments';

export interface EnrollmentRecordFinder {
  findRecord(tenantId: string, id: string): Promise<EnrollmentRecord | null>;
}

export async function requireEnrollmentRecord(
  finder: EnrollmentRecordFinder,
  tenantId: string,
  enrollmentId: string
): Promise<EnrollmentRecord> {
  const record = await finder.findRecord(tenantId, enrollmentId);
  if (!record) {
    throw new AppError('Enrollment tidak ditemukan di tenant ini', 404);
  }
  return record;
}

export function assertIndividualEnrollment(record: EnrollmentRecord): void {
  if (record.classId !== null) {
    throw new AppError('Enrollment ini bagian dari kelas kelompok. Kelola lewat Class Workspace', 409);
  }
}
