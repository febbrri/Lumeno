export const CLASS_STATUS_VALUES = ['active', 'completed'] as const;
export type ClassStatus = (typeof CLASS_STATUS_VALUES)[number];

export const MAX_MILESTONES_PER_CLASS = 50;
export const MAX_MENTORS_PER_CLASS = 20;
export const MAX_BULK_STUDENTS = 200;

export interface LearningClass {
  id: string;
  tenantId: string;
  courseId: string;
  name: string;
  status: ClassStatus;
  scheduleNote: string | null;
  startDate: Date | null;
  endDate: Date | null;
  createdAt: Date | null;
}

export interface ClassListItem extends LearningClass {
  courseName: string | null;
  mentorNames: string[];
  mentorCount: number;
  activeStudents: number;
}

export interface ListClassesParams {
  tenantId: string;
  status?: ClassStatus | undefined;
  courseId?: string | undefined;
  search?: string | undefined;
  page: number;
  limit: number;
}

export interface CreateClassRecord {
  tenantId: string;
  courseId: string;
  name: string;
  scheduleNote: string | null;
  startDate: Date | null;
  endDate: Date | null;
  mentorIds: string[];
}

export interface UpdateClassRecord {
  name?: string | undefined;
  scheduleNote?: string | null | undefined;
  startDate?: Date | null | undefined;
  endDate?: Date | null | undefined;
  status?: ClassStatus | undefined;
}

export interface ClassMentorItem {
  mentorId: string;
  name: string;
  email: string;
  status: 'active' | 'inactive';
  assignedAt: Date | null;
}

export interface ClassMilestone {
  id: string;
  classId: string;
  title: string;
  description: string | null;
  dueDate: Date | null;
  sortOrder: number;
  createdAt: Date | null;
}

export interface CreateMilestoneRecord {
  classId: string;
  title: string;
  description: string | null;
  dueDate: Date | null;
}

export interface UpdateMilestoneRecord {
  title?: string | undefined;
  description?: string | null | undefined;
  dueDate?: Date | null | undefined;
}

export interface ClassStudentRow {
  enrollmentId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  status: 'active' | 'completed' | 'dropped';
  startDate: Date | null;
  endDate: Date | null;
  completedLessons: number;
}

export interface ListClassStudentsParams {
  tenantId: string;
  classId: string;
  status?: 'active' | 'completed' | 'dropped' | undefined;
  search?: string | undefined;
  page: number;
  limit: number;
}

export type BulkSkipReason = 'not_found' | 'inactive' | 'already_enrolled';

export interface BulkEnrollResult {
  enrolled: Array<{ studentId: string; enrollmentId: string }>;
  skipped: Array<{ studentId: string; reason: BulkSkipReason }>;
}

export interface BulkKickResult {
  kicked: string[];
  notEnrolled: string[];
}
