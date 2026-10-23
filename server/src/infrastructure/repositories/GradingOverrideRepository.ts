import { eq } from 'drizzle-orm';
import { db } from '@/src/infrastructure/db/index';
import { classes, enrollments } from '@/src/infrastructure/db/schema';
import type { GradingPreset } from '@/domain/grading';
import type { GradingOverrideStore } from '@/application/use-cases/GradingOverrideUseCase';

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan GradingOverrideRepository.');
  }
  return db;
}

export class GradingOverrideRepository implements GradingOverrideStore {
  async setClassStyle(classId: string, style: GradingPreset | null): Promise<void> {
    await assertDb().update(classes).set({ gradingStyle: style }).where(eq(classes.id, classId));
  }

  async setEnrollmentStyle(enrollmentId: string, style: GradingPreset | null): Promise<void> {
    await assertDb().update(enrollments).set({ gradingStyle: style }).where(eq(enrollments.id, enrollmentId));
  }
}
