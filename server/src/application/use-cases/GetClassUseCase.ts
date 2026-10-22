import { AppError } from '@/domain/errors';
import { ClassRepository } from '@/infrastructure/repositories/ClassRepository';
import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { ClassMilestoneRepository } from '@/infrastructure/repositories/ClassMilestoneRepository';
import { findClassInTenant } from '@/application/use-cases/ClassAccess';
import type { LearningClass } from '@/domain/classes';
import type { LearningType } from '@/domain/courses';
import type { EnrollmentStatus } from '@/domain/enrollments';

export interface ClassWorkspaceOverview {
  class: LearningClass;
  course: { id: string; name: string; learningType: LearningType };
  counts: {
    mentors: number;
    milestones: number;
    students: Record<EnrollmentStatus, number>;
  };
}

export class GetClassUseCase {
  constructor(
    private classRepository: ClassRepository,
    private courseRepository: CourseRepository,
    private enrollmentRepository: EnrollmentRepository,
    private milestoneRepository: ClassMilestoneRepository
  ) {}

  async execute(tenantId: string, classId: string): Promise<ClassWorkspaceOverview> {
    const found = await findClassInTenant(this.classRepository, tenantId, classId);

    const course = await this.courseRepository.findById(found.courseId);
    if (!course) {
      throw new AppError('Course kelas ini tidak ditemukan', 404);
    }

    const [mentors, milestones, students] = await Promise.all([
      this.classRepository.countMentors(classId),
      this.milestoneRepository.count(classId),
      this.enrollmentRepository.countByClass(tenantId, classId),
    ]);

    return {
      class: found,
      course: { id: course.id, name: course.name, learningType: course.learningType },
      counts: { mentors, milestones, students },
    };
  }
}
