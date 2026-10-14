import { eq, and, or, like, isNull, desc, count, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { enrollments, users, courses } from '@/src/infrastructure/db/schema';
import { likePattern } from '@/infrastructure/repositories/UserRepository';
import type {
  Enrollment,
  EnrollmentListItem,
  EnrollmentStatus,
  CreateEnrollmentInput,
  ListIndividualEnrollmentsParams,
  StudentLearningHistoryItem,
} from '@/domain/enrollments';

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
      startDate: input.startDate ?? null,
      endDate: input.endDate ?? null,
    });

    const created = await this.findById(id);
    if (!created) {
      throw new Error('Gagal mengambil data enrollment setelah dibuat');
    }
    return created;
  }

  async findActiveByStudentAndCourse(tenantId: string, studentId: string, courseId: string): Promise<Enrollment | null> {
    const database = assertDb();

    const rows = await database
      .select()
      .from(enrollments)
      .where(
        and(
          eq(enrollments.tenantId, tenantId),
          eq(enrollments.studentId, studentId),
          eq(enrollments.courseId, courseId),
          eq(enrollments.status, 'active')
        )
      )
      .limit(1);

    const row = rows[0];
    return row ? toEnrollment(row) : null;
  }

  async countByMentor(tenantId: string, mentorId: string, status?: EnrollmentStatus): Promise<number> {
    const database = assertDb();

    const conditions = [eq(enrollments.tenantId, tenantId), eq(enrollments.mentorId, mentorId)];
    if (status) conditions.push(eq(enrollments.status, status));

    const rows = await database.select({ total: count() }).from(enrollments).where(and(...conditions));
    return Number(rows[0]?.total ?? 0);
  }

  async listIndividual(params: ListIndividualEnrollmentsParams): Promise<{ items: EnrollmentListItem[]; totalItems: number }> {
    const database = assertDb();
    const mentor = alias(users, 'mentor');

    const conditions = [eq(enrollments.tenantId, params.tenantId), isNull(enrollments.classId)];
    if (params.status) conditions.push(eq(enrollments.status, params.status));
    if (params.courseId) conditions.push(eq(enrollments.courseId, params.courseId));
    if (params.mentorId) conditions.push(eq(enrollments.mentorId, params.mentorId));
    if (params.search) {
      const pattern = likePattern(params.search);
      const searchCondition = or(like(users.name, pattern), like(users.email, pattern));
      if (searchCondition) conditions.push(searchCondition);
    }
    const whereClause = and(...conditions);

    const offset = (params.page - 1) * params.limit;

    const rows = await database
      .select({
        id: enrollments.id,
        studentId: enrollments.studentId,
        studentName: users.name,
        studentEmail: users.email,
        courseId: enrollments.courseId,
        courseName: courses.name,
        mentorId: enrollments.mentorId,
        mentorName: mentor.name,
        status: enrollments.status,
        startDate: enrollments.startDate,
        endDate: enrollments.endDate,
        createdAt: enrollments.createdAt,
      })
      .from(enrollments)
      .innerJoin(users, eq(users.id, enrollments.studentId))
      .leftJoin(courses, eq(courses.id, enrollments.courseId))
      .leftJoin(mentor, eq(mentor.id, enrollments.mentorId))
      .where(whereClause)
      .orderBy(desc(enrollments.createdAt), desc(enrollments.id))
      .limit(params.limit)
      .offset(offset);

    const totalResult = await database
      .select({ count: sql<number>`count(*)` })
      .from(enrollments)
      .innerJoin(users, eq(users.id, enrollments.studentId))
      .where(whereClause);

    return {
      items: rows.map((row) => ({ ...row, status: row.status as EnrollmentStatus })),
      totalItems: Number(totalResult[0]?.count ?? 0),
    };
  }

  async listByStudent(tenantId: string, studentId: string): Promise<StudentLearningHistoryItem[]> {
    const database = assertDb();
    const mentor = alias(users, 'mentor');

    const rows = await database
      .select({
        enrollmentId: enrollments.id,
        courseId: enrollments.courseId,
        courseName: courses.name,
        classId: enrollments.classId,
        mentorName: mentor.name,
        status: enrollments.status,
        startDate: enrollments.startDate,
        endDate: enrollments.endDate,
        completedLessons: sql<number>`(select count(*) from student_progress sp where sp.enrollment_id = ${enrollments.id} and sp.status = 'completed')`,
      })
      .from(enrollments)
      .leftJoin(courses, eq(courses.id, enrollments.courseId))
      .leftJoin(mentor, eq(mentor.id, enrollments.mentorId))
      .where(and(eq(enrollments.tenantId, tenantId), eq(enrollments.studentId, studentId)))
      .orderBy(desc(enrollments.createdAt), desc(enrollments.id));

    return rows.map((row) => ({
      ...row,
      status: row.status as EnrollmentStatus,
      completedLessons: Number(row.completedLessons ?? 0),
    }));
  }

  async findById(id: string): Promise<Enrollment | null> {
    const database = assertDb();
    const rows = await database.select().from(enrollments).where(eq(enrollments.id, id)).limit(1);
    const row = rows[0];
    return row ? toEnrollment(row) : null;
  }
}
