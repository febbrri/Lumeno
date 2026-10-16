import { AppError } from '@/domain/errors';
import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { ClassRepository } from '@/infrastructure/repositories/ClassRepository';
import { lookupSyllabus } from '@/application/services/CourseContentAccess';
import type { Course } from '@/domain/courses';
import type { CourseContentProvider, CourseSyllabus, SyllabusStatus } from '@/domain/courseContent';
import type { EnrollmentStatus } from '@/domain/enrollments';

export interface CourseOverview {
  course: Course;
  description: string | null;
  syllabusStatus: SyllabusStatus;
  syllabus: CourseSyllabus | null;
  stats: {
    enrollments: Record<EnrollmentStatus, number>;
    classes: number;
  };
}

export class GetCourseOverviewUseCase {
  constructor(
    private courseRepository: CourseRepository,
    private enrollmentRepository: EnrollmentRepository,
    private classRepository: ClassRepository,
    private contentProvider: CourseContentProvider
  ) {}

  async execute(tenantId: string, courseId: string): Promise<CourseOverview> {
    const course = await this.courseRepository.findById(courseId);
    if (!course || course.tenantId !== tenantId) {
      throw new AppError('Course tidak ditemukan di tenant ini', 404);
    }

    const [lookup, enrollments, classes] = await Promise.all([
      lookupSyllabus(this.contentProvider, tenantId, course.strapiCourseId),
      this.enrollmentRepository.countByCourse(tenantId, courseId),
      this.classRepository.countByCourse(tenantId, courseId),
    ]);

    return {
      course,
      description: lookup.course?.description ?? null,
      syllabusStatus: lookup.status,
      syllabus: lookup.course?.syllabus ?? null,
      stats: { enrollments, classes },
    };
  }
}
