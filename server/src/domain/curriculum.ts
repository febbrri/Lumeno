import type { Course } from '@/domain/courses';
import type { GradingPreset, GradingRules } from '@/domain/grading';

export const COURSE_STATUS_VALUES = ['draft', 'published'] as const;
export type CourseStatus = (typeof COURSE_STATUS_VALUES)[number];

export interface CurriculumCourse extends Course {
  status: CourseStatus;
  totalLessons: number | null;
  thumbnailUrl: string | null;
  gradingRules: GradingRules;
  updatedAt: Date | null;
}

export interface CurriculumCourseListItem extends CurriculumCourse {
  activeEnrollments: number;
  classCount: number;
}

export interface ListCurriculumCoursesParams {
  tenantId: string;
  search?: string | undefined;
  status?: CourseStatus | undefined;
  learningType?: 'sequential' | 'free_roam' | undefined;
  onlyCourseIds?: readonly string[] | undefined;
  page: number;
  limit: number;
}

export interface CreateCurriculumCourseRecord {
  tenantId: string;
  strapiCourseId: string;
  name: string;
  learningType: 'sequential' | 'free_roam';
  thumbnailUrl: string | null;
}

export interface UpdateCurriculumCourseRecord {
  name?: string | undefined;
  learningType?: 'sequential' | 'free_roam' | undefined;
  thumbnailUrl?: string | null | undefined;
}

export interface CourseUsageClass {
  classId: string;
  className: string;
  status: 'active' | 'completed';
  mentorNames: string[];
  activeStudents: number;
  gradingStyle: string | null;
}

export interface CourseUsageData {
  classes: CourseUsageClass[];
  individualEnrollments: number;
}

export interface CurriculumStore {
  findById(id: string): Promise<CurriculumCourse | null>;
  listByTenant(params: ListCurriculumCoursesParams): Promise<{ items: CurriculumCourseListItem[]; totalItems: number }>;
  countByTenant(tenantId: string): Promise<number>;
  create(input: CreateCurriculumCourseRecord): Promise<CurriculumCourse>;
  update(id: string, patch: UpdateCurriculumCourseRecord): Promise<CurriculumCourse>;
  setStatus(id: string, status: CourseStatus): Promise<CurriculumCourse>;
  setTotalLessons(id: string, totalLessons: number): Promise<void>;
  setGradingRules(id: string, style: GradingPreset | null, rules: GradingRules): Promise<CurriculumCourse>;
  remove(id: string): Promise<void>;
  listAssignedCourseIds(tenantId: string, teacherId: string): Promise<string[]>;
  getUsage(tenantId: string, courseId: string): Promise<CourseUsageData>;
  hasLearnerActivity(courseId: string, lessonIds?: readonly string[]): Promise<boolean>;
}
