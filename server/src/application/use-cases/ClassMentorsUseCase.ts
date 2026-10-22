import { AppError } from '@/domain/errors';
import { MAX_MENTORS_PER_CLASS } from '@/domain/classes';
import { ClassRepository } from '@/infrastructure/repositories/ClassRepository';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { findClassInTenant } from '@/application/use-cases/ClassAccess';
import { requireActiveMember, MENTOR_LABELS } from '@/application/services/TenantMemberAccess';
import type { ClassMentorItem } from '@/domain/classes';

export class ClassMentorsUseCase {
  constructor(
    private classRepository: ClassRepository,
    private userRepository: UserRepository
  ) {}

  async list(tenantId: string, classId: string): Promise<ClassMentorItem[]> {
    await findClassInTenant(this.classRepository, tenantId, classId);
    return this.classRepository.listMentors(classId);
  }

  async add(tenantId: string, classId: string, mentorId: string): Promise<ClassMentorItem[]> {
    await findClassInTenant(this.classRepository, tenantId, classId);
    await requireActiveMember(this.userRepository, tenantId, mentorId, 'teacher', MENTOR_LABELS);

    if (await this.classRepository.hasMentor(classId, mentorId)) {
      throw new AppError('Mentor ini sudah ditugaskan di kelas tersebut', 409);
    }

    const currentCount = await this.classRepository.countMentors(classId);
    if (currentCount >= MAX_MENTORS_PER_CLASS) {
      throw new AppError(`Maksimal ${MAX_MENTORS_PER_CLASS} mentor per kelas`, 409);
    }

    await this.classRepository.addMentor(classId, mentorId);
    return this.classRepository.listMentors(classId);
  }

  async remove(tenantId: string, classId: string, mentorId: string): Promise<ClassMentorItem[]> {
    await findClassInTenant(this.classRepository, tenantId, classId);

    if (!(await this.classRepository.hasMentor(classId, mentorId))) {
      throw new AppError('Mentor ini tidak bertugas di kelas tersebut', 404);
    }

    await this.classRepository.removeMentor(classId, mentorId);
    return this.classRepository.listMentors(classId);
  }
}
