import { AppError } from '@/domain/errors';
import { computeProgress } from '@/domain/courseContent';
import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { lookupSyllabus, totalLessonsOf } from '@/application/services/CourseContentAccess';
import type { CourseContentProvider, LearningProgress } from '@/domain/courseContent';
import type { CourseEnrollmentRow, EnrollmentStatus } from '@/domain/enrollments';

export interface CourseEnrollmentItem extends CourseEnrollmentRow {
  progress: LearningProgress;
}

export interface ListCourseEnrollmentsInput {
  tenantId: string;
  courseId: string;
  status?: EnrollmentStatus | undefined;
  search?: string | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export interface ListCourseEnrollmentsResult {
  items: CourseEnrollmentItem[];
  progressAvailable: boolean;
  pagination: { currentPage: number; totalPages: number; totalItems: number; limit: number };
}

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;

export class ListCourseEnrollmentsUseCase {
  constructor(
    private courseRepository: CourseRepository,
    private enrollmentRepository: EnrollmentRepository,
    private contentProvider: CourseContentProvider
  ) {}

  async execute(input: ListCourseEnrollmentsInput): Promise<ListCourseEnrollmentsResult> {
    const course = await this.courseRepository.findById(input.courseId);
    if (!course || course.tenantId !== input.tenantId) {
      throw new AppError('Course tidak ditemukan di tenant ini', 404);
    }

    const page = input.page && input.page > 0 ? Math.floor(input.page) : 1;
    const limit = input.limit && input.limit > 0 ? Math.min(Math.floor(input.limit), MAX_LIMIT) : DEFAULT_LIMIT;

    const [{ items, totalItems }, lookup] = await Promise.all([
      this.enrollmentRepository.listByCourse({
        tenantId: input.tenantId,
        courseId: input.courseId,
        status: input.status ?? 'active',
        search: input.search,
        page,
        limit,
      }),
      lookupSyllabus(this.contentProvider, input.tenantId, course.strapiCourseId),
    ]);

    const totalLessons = totalLessonsOf(lookup);

    return {
      items: items.map((row) => ({ ...row, progress: computeProgress(row.completedLessons, totalLessons) })),
      progressAvailable: totalLessons !== null,
      pagination: { currentPage: page, totalPages: Math.max(1, Math.ceil(totalItems / limit)), totalItems, limit },
    };
  }
}
