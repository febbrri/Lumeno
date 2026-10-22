export const SYLLABUS_LESSON_TYPES = ['text', 'video', 'quiz', 'assignment', 'file'] as const;
export type SyllabusLessonType = (typeof SYLLABUS_LESSON_TYPES)[number];

export interface SyllabusLesson {
  id: string;
  title: string;
  order: number;
  lessonType: string | null;
}

export interface SyllabusModule {
  id: string;
  title: string;
  order: number;
  lessons: SyllabusLesson[];
}

export interface CourseSyllabus {
  modules: SyllabusModule[];
  totalLessons: number;
}

export interface ContentCourse {
  id: string;
  name: string;
  description: string | null;
  tenantId: string | null;
}

export interface ContentCourseWithSyllabus extends ContentCourse {
  syllabus: CourseSyllabus;
}

export interface ContentCatalogPage {
  items: ContentCourse[];
  total: number;
}

export interface CourseContentProvider {
  getCourse(contentCourseId: string): Promise<ContentCourse | null>;
  getCourseWithSyllabus(contentCourseId: string): Promise<ContentCourseWithSyllabus | null>;
  listCourses(params: { tenantId: string; page: number; pageSize: number }): Promise<ContentCatalogPage>;
}

export type SyllabusStatus = 'available' | 'unavailable' | 'not_found' | 'tenant_mismatch';

export interface LearningProgress {
  completedLessons: number;
  totalLessons: number | null;
  percent: number | null;
}

export function computeProgress(completedLessons: number, totalLessons: number | null): LearningProgress {
  if (totalLessons === null || totalLessons <= 0) {
    return { completedLessons, totalLessons, percent: null };
  }
  const raw = (Math.min(completedLessons, totalLessons) / totalLessons) * 100;
  return { completedLessons, totalLessons, percent: Math.round(raw * 10) / 10 };
}
