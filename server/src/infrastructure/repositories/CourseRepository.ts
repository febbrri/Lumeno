import { eq, and, count } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { courses } from '@/src/infrastructure/db/schema';
import type { Course, LearningType, CreateCourseInput } from '@/domain/courses';

type CourseRow = typeof courses.$inferSelect;

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan CourseRepository.');
  }
  return db;
}

function toCourse(row: CourseRow): Course {
  return {
    id: row.id,
    tenantId: row.tenantId,
    strapiCourseId: row.strapiCourseId,
    name: row.name,
    learningType: row.learningType as LearningType,
    gradingStyle: row.gradingStyle,
    createdAt: row.createdAt,
  };
}

export class CourseRepository {
  /** Dipakai buat ngecek kuota MAX_COURSES sebelum registrasi course baru. */
  async countByTenant(tenantId: string): Promise<number> {
    const database = assertDb();

    const rows = await database.select({ total: count() }).from(courses).where(eq(courses.tenantId, tenantId));

    return Number(rows[0]?.total ?? 0);
  }

  async findByTenantAndStrapiId(tenantId: string, strapiCourseId: string): Promise<Course | null> {
    const database = assertDb();

    const rows = await database
      .select()
      .from(courses)
      .where(and(eq(courses.tenantId, tenantId), eq(courses.strapiCourseId, strapiCourseId)))
      .limit(1);

    const row = rows[0];
    return row ? toCourse(row) : null;
  }

  async create(input: CreateCourseInput): Promise<Course> {
    const database = assertDb();
    const id = randomUUID();

    await database.insert(courses).values({
      id,
      tenantId: input.tenantId,
      strapiCourseId: input.strapiCourseId,
      name: input.name,
      learningType: input.learningType ?? 'sequential',
      gradingStyle: input.gradingStyle ?? null,
    });

    const created = await this.findById(id);
    if (!created) {
      throw new Error('Gagal mengambil data course setelah dibuat');
    }
    return created;
  }

  async findById(id: string): Promise<Course | null> {
    const database = assertDb();
    const rows = await database.select().from(courses).where(eq(courses.id, id)).limit(1);
    const row = rows[0];
    return row ? toCourse(row) : null;
  }
}
