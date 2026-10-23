import type { EnrollmentStatus } from '@/domain/enrollments';
import type { CourseStatus } from '@/domain/curriculum';
import type { GradingRules } from '@/domain/grading';
import type { ProgressStatus } from '@/domain/learning';
import type { LearningType } from '@/domain/courses';

export interface TeacherScope {
  teacherId: string | null;
}

export interface EnrollmentContext {
  id: string;
  tenantId: string;
  status: EnrollmentStatus;
  studentId: string;
  studentName: string;
  studentEmail: string;
  courseId: string | null;
  courseName: string | null;
  strapiCourseId: string | null;
  courseStatus: CourseStatus | null;
  learningType: LearningType | null;
  courseGradingStyle: string | null;
  courseGradingRules: GradingRules;
  enrollmentGradingStyle: string | null;
  classId: string | null;
  className: string | null;
  classGradingStyle: string | null;
  mentorId: string | null;
  mentorName: string | null;
  classMentorIds: string[];
}

export interface ScopeEnrollmentRow {
  enrollmentId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  courseId: string | null;
  courseName: string | null;
  totalLessons: number | null;
  classId: string | null;
  className: string | null;
  status: EnrollmentStatus;
  startDate: Date | null;
  createdAt: Date | null;
  completedLessons: number;
  lastActivityAt: Date | null;
  failedQuizzes: number;
  pendingGrading: number;
}

export interface ScopeEnrollmentFilter {
  status?: EnrollmentStatus | undefined;
  classId?: string | undefined;
  courseId?: string | undefined;
  individualOnly?: boolean | undefined;
}

export interface ScopeClassRow {
  id: string;
  name: string;
  courseId: string;
  courseName: string | null;
  totalLessons: number | null;
  status: 'active' | 'completed';
  scheduleNote: string | null;
  startDate: Date | null;
  endDate: Date | null;
  activeStudents: number;
  pendingGrading: number;
}

export interface MilestoneDue {
  id: string;
  classId: string;
  className: string | null;
  title: string;
  dueDate: Date;
}

export interface LearningContextStore {
  findEnrollment(tenantId: string, enrollmentId: string): Promise<EnrollmentContext | null>;
  listStudentEnrollments(tenantId: string, studentId: string): Promise<EnrollmentContext[]>;
  listScopeEnrollments(tenantId: string, scope: TeacherScope, filter: ScopeEnrollmentFilter): Promise<ScopeEnrollmentRow[]>;
  listScopeClasses(tenantId: string, scope: TeacherScope): Promise<ScopeClassRow[]>;
  listUpcomingMilestones(tenantId: string, classIds: readonly string[], from: Date, limit: number): Promise<MilestoneDue[]>;
}

export interface ProgressRecord {
  enrollmentId: string;
  lessonId: string;
  status: ProgressStatus;
  score: number | null;
  feedback: string | null;
  completedAt: Date | null;
  updatedAt: Date | null;
}

export interface MarkCompletedInput {
  enrollmentId: string;
  lessonId: string;
  score?: number | null | undefined;
  feedback?: string | null | undefined;
}

export interface ProgressStore {
  listByEnrollment(enrollmentId: string): Promise<ProgressRecord[]>;
  listByEnrollments(enrollmentIds: readonly string[]): Promise<ProgressRecord[]>;
  markCompleted(input: MarkCompletedInput): Promise<void>;
  markInProgress(enrollmentId: string, lessonId: string): Promise<void>;
}

export type SubmissionKind = 'quiz' | 'assignment';
export type SubmissionStatus = 'submitted' | 'graded';

export interface SubmissionRecord {
  id: string;
  tenantId: string;
  enrollmentId: string;
  lessonId: string;
  kind: SubmissionKind;
  attempt: number;
  status: SubmissionStatus;
  answers: unknown;
  textContent: string | null;
  url: string | null;
  fileKey: string | null;
  fileName: string | null;
  fileSize: number | null;
  score: number | null;
  maxScore: number | null;
  passed: boolean | null;
  feedback: string | null;
  gradedBy: string | null;
  submittedAt: Date;
  gradedAt: Date | null;
}

export interface NewSubmission {
  tenantId: string;
  enrollmentId: string;
  lessonId: string;
  kind: SubmissionKind;
  attempt: number;
  status: SubmissionStatus;
  answers?: unknown;
  textContent?: string | null | undefined;
  url?: string | null | undefined;
  fileKey?: string | null | undefined;
  fileName?: string | null | undefined;
  fileSize?: number | null | undefined;
  score?: number | null | undefined;
  maxScore?: number | null | undefined;
  passed?: boolean | null | undefined;
}

export interface SubmissionContentPatch {
  textContent: string | null;
  url: string | null;
  fileKey: string | null;
  fileName: string | null;
  fileSize: number | null;
}

export interface GradeInput {
  score: number;
  maxScore: number;
  feedback: string | null;
  gradedBy: string;
}

export interface QueueFilter {
  status?: SubmissionStatus | undefined;
  courseId?: string | undefined;
  classId?: string | undefined;
  page: number;
  limit: number;
}

export interface QueueItem {
  id: string;
  enrollmentId: string;
  studentId: string;
  studentName: string;
  courseId: string | null;
  courseName: string | null;
  strapiCourseId: string | null;
  classId: string | null;
  className: string | null;
  lessonId: string;
  attempt: number;
  status: SubmissionStatus;
  submittedAt: Date;
  gradedAt: Date | null;
  score: number | null;
  maxScore: number | null;
}

export interface SubmissionStore {
  create(input: NewSubmission): Promise<SubmissionRecord>;
  replaceContent(id: string, patch: SubmissionContentPatch): Promise<SubmissionRecord>;
  applyGrade(id: string, input: GradeInput): Promise<SubmissionRecord>;
  findById(tenantId: string, id: string): Promise<SubmissionRecord | null>;
  findByFileKey(tenantId: string, fileKey: string): Promise<SubmissionRecord | null>;
  listByEnrollment(enrollmentId: string): Promise<SubmissionRecord[]>;
  listQueue(tenantId: string, scope: TeacherScope, filter: QueueFilter): Promise<{ items: QueueItem[]; total: number }>;
  findNextPending(tenantId: string, scope: TeacherScope, filter: Pick<QueueFilter, 'courseId' | 'classId'>, excludeId: string): Promise<string | null>;
  countPending(tenantId: string, scope: TeacherScope): Promise<number>;
  listRecentFeedback(tenantId: string, studentId: string, limit: number): Promise<SubmissionRecord[]>;
}

export type ReportStatus = 'draft' | 'published';

export interface ReportRecord {
  id: string;
  tenantId: string;
  enrollmentId: string;
  gradingStyle: string;
  status: ReportStatus;
  finalScore: number | null;
  mentorNotes: string | null;
  metadata: Record<string, unknown>;
  issuedBy: string | null;
  publishedAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface SaveReportDraftInput {
  tenantId: string;
  enrollmentId: string;
  gradingStyle: string;
  finalScore: number | null;
  mentorNotes: string | null;
  metadata: Record<string, unknown>;
  issuedBy: string;
}

export interface PublishedReportListItem extends ReportRecord {
  courseName: string | null;
  className: string | null;
}

export interface ReportStore {
  findByEnrollment(enrollmentId: string): Promise<ReportRecord | null>;
  saveDraft(input: SaveReportDraftInput): Promise<ReportRecord>;
  publish(id: string, input: { issuedBy: string; finalScore: number | null; metadata: Record<string, unknown> }): Promise<ReportRecord>;
  listPublishedForStudent(tenantId: string, studentId: string): Promise<PublishedReportListItem[]>;
}
