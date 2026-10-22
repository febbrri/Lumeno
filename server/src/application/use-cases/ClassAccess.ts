import { AppError } from '@/domain/errors';
import type { LearningClass } from '@/domain/classes';

export interface ClassFinder {
  findById(id: string): Promise<LearningClass | null>;
}

export async function findClassInTenant(finder: ClassFinder, tenantId: string, classId: string): Promise<LearningClass> {
  const found = await finder.findById(classId);
  if (!found || found.tenantId !== tenantId) {
    throw new AppError('Kelas tidak ditemukan di tenant ini', 404);
  }
  return found;
}
