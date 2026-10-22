import { computeProgress } from '@/domain/courseContent';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { requireEnrollmentRecord } from '@/application/use-cases/EnrollmentRecordAccess';
import { lookupSyllabus, totalLessonsOf } from '@/application/services/CourseContentAccess';
import type { CourseContentProvider, LearningProgress } from '@/domain/courseContent';
import type { EnrollmentRecord } from '@/domain/enrollments';

export interface EnrollmentRecordDetail {
  enrollment: Omit<EnrollmentRecord, 'completedLessons' | 'strapiCourseId'>;
  progress: LearningProgress;
  progressAvailable: boolean;
}

export class GetEnrollmentRecordUseCase {
  constructor(
    private enrollmentRepository: EnrollmentRepository,
    private contentProvider: CourseContentProvider
  ) {}

  async execute(tenantId: string, enrollmentId: string): Promise<EnrollmentRecordDetail> {
    const record = await requireEnrollmentRecord(this.enrollmentRepository, tenantId, enrollmentId);

    const totalLessons = record.strapiCourseId
      ? totalLessonsOf(await lookupSyllabus(this.contentProvider, tenantId, record.strapiCourseId))
      : null;

    const { completedLessons, strapiCourseId: _strapiCourseId, ...enrollment } = record;
    return {
      enrollment,
      progress: computeProgress(completedLessons, totalLessons),
      progressAvailable: totalLessons !== null,
    };
  }
}
