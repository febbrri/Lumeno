export const ENROLLMENT_STATUS_VALUES = ['active', 'completed', 'dropped'] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUS_VALUES)[number];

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
  startDate?: Date | null | undefined;
  endDate?: Date | null | undefined;
}

export interface EnrollmentListItem {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  courseId: string | null;
  courseName: string | null;
  mentorId: string | null;
  mentorName: string | null;
  status: EnrollmentStatus;
  startDate: Date | null;
  endDate: Date | null;
  createdAt: Date | null;
}

export interface ListIndividualEnrollmentsParams {
  tenantId: string;
  status?: EnrollmentStatus | undefined;
  courseId?: string | undefined;
  mentorId?: string | undefined;
  search?: string | undefined;
  page: number;
  limit: number;
}

export interface EnrollmentRecord {
  id: string;
  tenantId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  courseId: string | null;
  courseName: string | null;
  strapiCourseId: string | null;
  classId: string | null;
  className: string | null;
  mentorId: string | null;
  mentorName: string | null;
  status: EnrollmentStatus;
  startDate: Date | null;
  endDate: Date | null;
  createdAt: Date | null;
  completedLessons: number;
}

export interface CourseEnrollmentRow {
  enrollmentId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  mentorId: string | null;
  mentorName: string | null;
  classId: string | null;
  className: string | null;
  status: EnrollmentStatus;
  startDate: Date | null;
  endDate: Date | null;
  completedLessons: number;
}

export interface ListCourseEnrollmentsParams {
  tenantId: string;
  courseId: string;
  status?: EnrollmentStatus | undefined;
  search?: string | undefined;
  page: number;
  limit: number;
}

export interface UpdateEnrollmentDatesRecord {
  startDate?: Date | null | undefined;
  endDate?: Date | null | undefined;
}

export interface StudentLearningHistoryItem {
  enrollmentId: string;
  courseId: string | null;
  courseName: string | null;
  classId: string | null;
  mentorName: string | null;
  status: EnrollmentStatus;
  startDate: Date | null;
  endDate: Date | null;
  completedLessons: number;
}
