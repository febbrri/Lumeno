import { AppError } from '@/domain/errors';
import { assertDateRange } from '@/domain/dateRange';
import { MAX_MENTORS_PER_CLASS } from '@/domain/classes';
import { ClassRepository } from '@/infrastructure/repositories/ClassRepository';
import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { assertActiveMember, MENTOR_LABELS } from '@/application/services/TenantMemberAccess';
import type { LearningClass } from '@/domain/classes';

export interface CreateClassInput {
  tenantId: string;
  name: string;
  courseId: string;
  startDate?: Date | null | undefined;
  endDate?: Date | null | undefined;
  scheduleNote?: string | null | undefined;
  mentorIds?: string[] | undefined;
}

export class CreateClassUseCase {
  constructor(
    private classRepository: ClassRepository,
    private courseRepository: CourseRepository,
    private userRepository: UserRepository
  ) {}

  async execute(input: CreateClassInput): Promise<LearningClass> {
    const course = await this.courseRepository.findById(input.courseId);
    if (!course || course.tenantId !== input.tenantId) {
      throw new AppError('Course tidak ditemukan di tenant ini', 404);
    }

    const startDate = input.startDate ?? null;
    const endDate = input.endDate ?? null;
    assertDateRange(startDate, endDate);

    const mentorIds = [...new Set(input.mentorIds ?? [])];
    if (mentorIds.length > MAX_MENTORS_PER_CLASS) {
      throw new AppError(`Maksimal ${MAX_MENTORS_PER_CLASS} mentor per kelas`, 400);
    }

    if (mentorIds.length > 0) {
      const found = await this.userRepository.findByIds(mentorIds);
      const byId = new Map(found.map((user) => [user.id, user]));
      for (const mentorId of mentorIds) {
        assertActiveMember(byId.get(mentorId) ?? null, input.tenantId, 'teacher', MENTOR_LABELS);
      }
    }

    return this.classRepository.create({
      tenantId: input.tenantId,
      courseId: input.courseId,
      name: input.name,
      scheduleNote: input.scheduleNote ?? null,
      startDate,
      endDate,
      mentorIds,
    });
  }
}
