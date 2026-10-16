import { eq, and, asc, like, count, sql, inArray } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { courses } from '@/src/infrastructure/db/schema';
import { likePattern } from '@/infrastructure/repositories/UserRepository';
import type { Course, CourseListItem, LearningType, CreateCourseInput, ListCoursesParams } from '@/domain/courses';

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
  async countByTenant(tenantId: string): Promise<number> {
    const database = assertDb();

    const rows = await database.select({ total: count() }).from(courses).where(eq(courses.tenantId, tenantId));

    return Number(rows[0]?.total ?? 0);
  }

  async listByTenant(params: ListCoursesParams): Promise<{ items: CourseListItem[]; totalItems: number }> {
    const database = assertDb();

    const conditions = [eq(courses.tenantId, params.tenantId)];
    if (params.search) conditions.push(like(courses.name, likePattern(params.search)));
    const whereClause = and(...conditions);

    const offset = (params.page - 1) * params.limit;

    const rows = await database
      .select({
        course: courses,
        activeEnrollments: sql<number>`(select count(*) from enrollments e where e.course_id = ${courses.id} and e.status = 'active')`,
        classCount: sql<number>`(select count(*) from classes c where c.course_id = ${courses.id})`,
      })
      .from(courses)
      .where(whereClause)
      .orderBy(asc(courses.name), asc(courses.id))
      .limit(params.limit)
      .offset(offset);

    const totalResult = await database.select({ count: sql<number>`count(*)` }).from(courses).where(whereClause);

    return {
      items: rows.map((row) => ({
        ...toCourse(row.course),
        activeEnrollments: Number(row.activeEnrollments ?? 0),
        classCount: Number(row.classCount ?? 0),
      })),
      totalItems: Number(totalResult[0]?.count ?? 0),
    };
  }

  async findRegisteredStrapiIds(tenantId: string, strapiCourseIds: string[]): Promise<Set<string>> {
    if (strapiCourseIds.length === 0) return new Set();
    const database = assertDb();

    const rows = await database
      .select({ strapiCourseId: courses.strapiCourseId })
      .from(courses)
      .where(and(eq(courses.tenantId, tenantId), inArray(courses.strapiCourseId, strapiCourseIds)));

    return new Set(rows.map((row) => row.strapiCourseId));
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
