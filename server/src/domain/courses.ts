export const LEARNING_TYPE_VALUES = ['sequential', 'free_roam'] as const;
export type LearningType = (typeof LEARNING_TYPE_VALUES)[number];

export interface Course {
  id: string;
  tenantId: string;
  strapiCourseId: string;
  name: string;
  learningType: LearningType;
  gradingStyle: string | null;
  createdAt: Date | null;
}

export interface CourseListItem extends Course {
  activeEnrollments: number;
  classCount: number;
}

export interface ListCoursesParams {
  tenantId: string;
  search?: string | undefined;
  page: number;
  limit: number;
}

export interface CreateCourseInput {
  tenantId: string;
  strapiCourseId: string;
  name: string;
  learningType?: LearningType | undefined;
  gradingStyle?: string | null | undefined;
}
