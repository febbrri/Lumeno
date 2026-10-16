import { assertDateRange } from '@/domain/dateRange';
import { ClassRepository } from '@/infrastructure/repositories/ClassRepository';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { findClassInTenant } from '@/application/use-cases/ClassAccess';
import type { ClassStatus, LearningClass } from '@/domain/classes';

export interface UpdateClassInput {
  tenantId: string;
  classId: string;
  name?: string | undefined;
  scheduleNote?: string | null | undefined;
  startDate?: Date | null | undefined;
  endDate?: Date | null | undefined;
  status?: ClassStatus | undefined;
}

export class UpdateClassUseCase {
  constructor(
    private classRepository: ClassRepository,
    private enrollmentRepository: EnrollmentRepository
  ) {}

  async execute(input: UpdateClassInput): Promise<LearningClass> {
    const current = await findClassInTenant(this.classRepository, input.tenantId, input.classId);

    const startDate = input.startDate !== undefined ? input.startDate : current.startDate;
    const endDate = input.endDate !== undefined ? input.endDate : current.endDate;
    assertDateRange(startDate, endDate);

    const updated = await this.classRepository.update(input.classId, {
      name: input.name,
      scheduleNote: input.scheduleNote,
      startDate: input.startDate,
      endDate: input.endDate,
      status: input.status,
    });

    if (input.status === 'completed') {
      await this.enrollmentRepository.completeActiveByClass(input.tenantId, input.classId);
    }

    return updated;
  }
}
