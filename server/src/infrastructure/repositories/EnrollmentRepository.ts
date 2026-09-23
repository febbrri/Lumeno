import { eq, and, count } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { enrollments } from '@/src/infrastructure/db/schema';
import type { Enrollment, EnrollmentStatus, CreateEnrollmentInput } from '@/domain/enrollments';

type EnrollmentRow = typeof enrollments.$inferSelect;

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan EnrollmentRepository.');
  }
  return db;
}

function toEnrollment(row: EnrollmentRow): Enrollment {
  return {
    id: row.id,
    tenantId: row.tenantId,
    studentId: row.studentId,
    courseId: row.courseId,
    classId: row.classId,
    mentorId: row.mentorId,
    status: row.status as EnrollmentStatus,
    startDate: row.startDate,
    endDate: row.endDate,
    createdAt: row.createdAt,
  };
}

export class EnrollmentRepository {
  /** Dipakai buat ngecek kuota MAX_ACTIVE_STUDENTS sebelum bikin enrollment baru. */
  async countActiveByTenant(tenantId: string): Promise<number> {
    const database = assertDb();

    const rows = await database
      .select({ total: count() })
      .from(enrollments)
      .where(and(eq(enrollments.tenantId, tenantId), eq(enrollments.status, 'active')));

    return Number(rows[0]?.total ?? 0);
  }

  async create(input: CreateEnrollmentInput): Promise<Enrollment> {
    const database = assertDb();
    const id = randomUUID();

    await database.insert(enrollments).values({
      id,
      tenantId: input.tenantId,
      studentId: input.studentId,
      courseId: input.courseId ?? null,
      classId: input.classId ?? null,
      mentorId: input.mentorId ?? null,
      status: 'active',
    });

    const created = await this.findById(id);
    if (!created) {
      throw new Error('Gagal mengambil data enrollment setelah dibuat');
    }
    return created;
  }

  async findById(id: string): Promise<Enrollment | null> {
    const database = assertDb();
    const rows = await database.select().from(enrollments).where(eq(enrollments.id, id)).limit(1);
    const row = rows[0];
    return row ? toEnrollment(row) : null;
  }
}
