import { eq, inArray, sql } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { studentProgress } from '@/src/infrastructure/db/schema';
import { toNumber } from '@/infrastructure/repositories/teacherScope';
import type { MarkCompletedInput, ProgressRecord, ProgressStore } from '@/domain/learningPorts';
import type { ProgressStatus } from '@/domain/learning';

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan ProgressRepository.');
  }
  return db;
}

function toRecord(row: typeof studentProgress.$inferSelect): ProgressRecord {
  return {
    enrollmentId: row.enrollmentId,
    lessonId: row.strapiLessonId,
    status: row.status === 'completed' ? 'completed' : ('in_progress' as ProgressStatus),
    score: toNumber(row.score),
    feedback: row.feedback,
    completedAt: row.completedAt,
    updatedAt: row.updatedAt,
  };
}

export class ProgressRepository implements ProgressStore {
  async listByEnrollment(enrollmentId: string): Promise<ProgressRecord[]> {
    const database = assertDb();
    const rows = await database.select().from(studentProgress).where(eq(studentProgress.enrollmentId, enrollmentId));
    return rows.map(toRecord);
  }

  async listByEnrollments(enrollmentIds: readonly string[]): Promise<ProgressRecord[]> {
    if (enrollmentIds.length === 0) return [];
    const database = assertDb();
    const rows = await database.select().from(studentProgress).where(inArray(studentProgress.enrollmentId, [...enrollmentIds]));
    return rows.map(toRecord);
  }

  async markCompleted(input: MarkCompletedInput): Promise<void> {
    const database = assertDb();
    const score = input.score === undefined || input.score === null ? null : String(input.score);

    await database
      .insert(studentProgress)
      .values({
        id: randomUUID(),
        enrollmentId: input.enrollmentId,
        strapiLessonId: input.lessonId,
        status: 'completed',
        score,
        feedback: input.feedback ?? null,
        completedAt: new Date(),
      })
      .onDuplicateKeyUpdate({
        set: {
          status: 'completed',
          score: sql`coalesce(values(${studentProgress.score}), ${studentProgress.score})`,
          feedback: sql`coalesce(values(${studentProgress.feedback}), ${studentProgress.feedback})`,
          completedAt: sql`coalesce(${studentProgress.completedAt}, values(${studentProgress.completedAt}))`,
        },
      });
  }

  async markInProgress(enrollmentId: string, lessonId: string): Promise<void> {
    const database = assertDb();
    await database
      .insert(studentProgress)
      .ignore()
      .values({ id: randomUUID(), enrollmentId, strapiLessonId: lessonId, status: 'in_progress' });
  }
}
