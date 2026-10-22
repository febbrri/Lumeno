import { AppError } from '@/domain/errors';
import { MAX_MILESTONES_PER_CLASS } from '@/domain/classes';
import { ClassRepository } from '@/infrastructure/repositories/ClassRepository';
import { ClassMilestoneRepository } from '@/infrastructure/repositories/ClassMilestoneRepository';
import { findClassInTenant } from '@/application/use-cases/ClassAccess';
import type { ClassMilestone, UpdateMilestoneRecord } from '@/domain/classes';

export interface CreateMilestoneInput {
  title: string;
  description?: string | null | undefined;
  dueDate?: Date | null | undefined;
}

export class ClassMilestonesUseCase {
  constructor(
    private classRepository: ClassRepository,
    private milestoneRepository: ClassMilestoneRepository
  ) {}

  async list(tenantId: string, classId: string): Promise<ClassMilestone[]> {
    await findClassInTenant(this.classRepository, tenantId, classId);
    return this.milestoneRepository.list(classId);
  }

  async create(tenantId: string, classId: string, input: CreateMilestoneInput): Promise<ClassMilestone> {
    await findClassInTenant(this.classRepository, tenantId, classId);

    const existing = await this.milestoneRepository.count(classId);
    if (existing >= MAX_MILESTONES_PER_CLASS) {
      throw new AppError(`Maksimal ${MAX_MILESTONES_PER_CLASS} milestone per kelas`, 409);
    }

    return this.milestoneRepository.create({
      classId,
      title: input.title,
      description: input.description ?? null,
      dueDate: input.dueDate ?? null,
    });
  }

  async update(tenantId: string, classId: string, milestoneId: string, changes: UpdateMilestoneRecord): Promise<ClassMilestone> {
    await findClassInTenant(this.classRepository, tenantId, classId);
    await this.requireMilestone(classId, milestoneId);

    return this.milestoneRepository.update(classId, milestoneId, changes);
  }

  async remove(tenantId: string, classId: string, milestoneId: string): Promise<ClassMilestone[]> {
    await findClassInTenant(this.classRepository, tenantId, classId);
    await this.requireMilestone(classId, milestoneId);

    await this.milestoneRepository.delete(classId, milestoneId);
    return this.milestoneRepository.list(classId);
  }

  async reorder(tenantId: string, classId: string, orderedIds: string[]): Promise<ClassMilestone[]> {
    await findClassInTenant(this.classRepository, tenantId, classId);

    const current = await this.milestoneRepository.list(classId);
    const currentIds = new Set(current.map((milestone) => milestone.id));
    const requested = new Set(orderedIds);

    const sameSet =
      orderedIds.length === current.length &&
      requested.size === orderedIds.length &&
      orderedIds.every((id) => currentIds.has(id));
    if (!sameSet) {
      throw new AppError('Daftar urutan harus memuat semua milestone kelas ini tepat satu kali', 400);
    }

    await this.milestoneRepository.reorder(classId, orderedIds);
    return this.milestoneRepository.list(classId);
  }

  private async requireMilestone(classId: string, milestoneId: string): Promise<void> {
    const found = await this.milestoneRepository.findById(classId, milestoneId);
    if (!found) {
      throw new AppError('Milestone tidak ditemukan di kelas ini', 404);
    }
  }
}
