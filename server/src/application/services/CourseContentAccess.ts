import { AppError } from '@/domain/errors';
import type { ContentCourseWithSyllabus, CourseContentProvider, SyllabusStatus } from '@/domain/courseContent';

export interface SyllabusLookup {
  status: SyllabusStatus;
  course: ContentCourseWithSyllabus | null;
}

export async function lookupSyllabus(
  provider: CourseContentProvider,
  tenantId: string,
  contentCourseId: string
): Promise<SyllabusLookup> {
  let course: ContentCourseWithSyllabus | null;
  try {
    course = await provider.getCourseWithSyllabus(contentCourseId);
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 503) {
      return { status: 'unavailable', course: null };
    }
    throw error;
  }

  if (!course) return { status: 'not_found', course: null };
  if (course.tenantId !== tenantId) return { status: 'tenant_mismatch', course: null };
  return { status: 'available', course };
}

export function totalLessonsOf(lookup: SyllabusLookup): number | null {
  return lookup.course ? lookup.course.syllabus.totalLessons : null;
}
