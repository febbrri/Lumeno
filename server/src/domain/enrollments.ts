export type EnrollmentStatus = 'active' | 'completed' | 'dropped';

export interface Enrollment {
  id: string;
  tenantId: string;
  studentId: string;
  courseId: string | null;
  classId: string | null;
  mentorId: string | null;
  status: EnrollmentStatus;
  startDate: Date | null;
  endDate: Date | null;
  createdAt: Date | null;
}

export interface CreateEnrollmentInput {
  tenantId: string;
  studentId: string;
  courseId?: string | null | undefined;
  classId?: string | null | undefined;
  mentorId?: string | null | undefined;
}
