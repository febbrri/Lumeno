import { eq, and, or, like, isNull, desc, count, sql, inArray } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { enrollments, users, courses, classes } from '@/src/infrastructure/db/schema';
import { likePattern } from '@/infrastructure/repositories/UserRepository';
import type {
  Enrollment,
  EnrollmentListItem,
  EnrollmentRecord,
  EnrollmentStatus,
  CourseEnrollmentRow,
  CreateEnrollmentInput,
  ListCourseEnrollmentsParams,
  ListIndividualEnrollmentsParams,
  StudentLearningHistoryItem,
  UpdateEnrollmentDatesRecord,
} from '@/domain/enrollments';
import type { ClassStudentRow, ListClassStudentsParams } from '@/domain/classes';

const COMPLETED_LESSONS_SQL = sql<number>`(select count(*) from student_progress sp where sp.enrollment_id = ${enrollments.id} and sp.status = 'completed')`;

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

  async createMany(inputs: CreateEnrollmentInput[]): Promise<Enrollment[]> {
    if (inputs.length === 0) return [];
    const database = assertDb();

    const rows = inputs.map((input) => ({
      id: randomUUID(),
      tenantId: input.tenantId,
      studentId: input.studentId,
      courseId: input.courseId ?? null,
      classId: input.classId ?? null,
      mentorId: input.mentorId ?? null,
      status: 'active' as const,
      startDate: input.startDate ?? null,
      endDate: input.endDate ?? null,
    }));

    await database.insert(enrollments).values(rows);

    const created = await database
      .select()
      .from(enrollments)
      .where(inArray(enrollments.id, rows.map((row) => row.id)));
    return created.map(toEnrollment);
  }

  async findActiveStudentIdsInCourse(tenantId: string, courseId: string, studentIds: string[]): Promise<Set<string>> {
    if (studentIds.length === 0) return new Set();
    const database = assertDb();

    const rows = await database
      .select({ studentId: enrollments.studentId })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.tenantId, tenantId),
          eq(enrollments.courseId, courseId),
          eq(enrollments.status, 'active'),
          inArray(enrollments.studentId, studentIds)
        )
      );

    return new Set(rows.map((row) => row.studentId));
  }

  async findActiveByClassAndStudents(tenantId: string, classId: string, studentIds: string[]): Promise<Enrollment[]> {
    if (studentIds.length === 0) return [];
    const database = assertDb();

    const rows = await database
      .select()
      .from(enrollments)
      .where(
        and(
          eq(enrollments.tenantId, tenantId),
          eq(enrollments.classId, classId),
          eq(enrollments.status, 'active'),
          inArray(enrollments.studentId, studentIds)
        )
      );

    return rows.map(toEnrollment);
  }

  async updateStatusByIds(ids: string[], status: EnrollmentStatus): Promise<void> {
    if (ids.length === 0) return;
    const database = assertDb();

    await database.update(enrollments).set({ status }).where(inArray(enrollments.id, ids));
  }

  async completeActiveByClass(tenantId: string, classId: string): Promise<void> {
    const database = assertDb();

    await database
      .update(enrollments)
      .set({ status: 'completed' })
      .where(and(eq(enrollments.tenantId, tenantId), eq(enrollments.classId, classId), eq(enrollments.status, 'active')));
  }

  async countDistinctActiveStudents(tenantId: string): Promise<number> {
    const database = assertDb();

    const rows = await database
      .select({ total: sql<number>`count(distinct ${enrollments.studentId})` })
      .from(enrollments)
      .where(and(eq(enrollments.tenantId, tenantId), eq(enrollments.status, 'active')));

    return Number(rows[0]?.total ?? 0);
  }

  async countByCourse(tenantId: string, courseId: string): Promise<Record<EnrollmentStatus, number>> {
    const database = assertDb();

    const rows = await database
      .select({ status: enrollments.status, total: count() })
      .from(enrollments)
      .where(and(eq(enrollments.tenantId, tenantId), eq(enrollments.courseId, courseId)))
      .groupBy(enrollments.status);

    const result: Record<EnrollmentStatus, number> = { active: 0, completed: 0, dropped: 0 };
    for (const row of rows) {
      if (row.status === 'active' || row.status === 'completed' || row.status === 'dropped') {
        result[row.status] = Number(row.total);
      }
    }
    return result;
  }

  async countByClass(tenantId: string, classId: string): Promise<Record<EnrollmentStatus, number>> {
    const database = assertDb();

    const rows = await database
      .select({ status: enrollments.status, total: count() })
      .from(enrollments)
      .where(and(eq(enrollments.tenantId, tenantId), eq(enrollments.classId, classId)))
      .groupBy(enrollments.status);

    const result: Record<EnrollmentStatus, number> = { active: 0, completed: 0, dropped: 0 };
    for (const row of rows) {
      if (row.status === 'active' || row.status === 'completed' || row.status === 'dropped') {
        result[row.status] = Number(row.total);
      }
    }
    return result;
  }

  async listByClass(params: ListClassStudentsParams): Promise<{ items: ClassStudentRow[]; totalItems: number }> {
    const database = assertDb();

    const conditions = [eq(enrollments.tenantId, params.tenantId), eq(enrollments.classId, params.classId)];
    if (params.status) conditions.push(eq(enrollments.status, params.status));
    if (params.search) {
      const pattern = likePattern(params.search);
      const searchCondition = or(like(users.name, pattern), like(users.email, pattern));
      if (searchCondition) conditions.push(searchCondition);
    }
    const whereClause = and(...conditions);

    const offset = (params.page - 1) * params.limit;

    const rows = await database
      .select({
        enrollmentId: enrollments.id,
        studentId: enrollments.studentId,
        studentName: users.name,
        studentEmail: users.email,
        status: enrollments.status,
        startDate: enrollments.startDate,
        endDate: enrollments.endDate,
        completedLessons: COMPLETED_LESSONS_SQL,
      })
      .from(enrollments)
      .innerJoin(users, eq(users.id, enrollments.studentId))
      .where(whereClause)
      .orderBy(users.name, enrollments.id)
      .limit(params.limit)
      .offset(offset);

    const totalResult = await database
      .select({ count: sql<number>`count(*)` })
      .from(enrollments)
      .innerJoin(users, eq(users.id, enrollments.studentId))
      .where(whereClause);

    return {
      items: rows.map((row) => ({
        ...row,
        status: row.status as EnrollmentStatus,
        completedLessons: Number(row.completedLessons ?? 0),
      })),
      totalItems: Number(totalResult[0]?.count ?? 0),
    };
  }

  async listByCourse(params: ListCourseEnrollmentsParams): Promise<{ items: CourseEnrollmentRow[]; totalItems: number }> {
    const database = assertDb();
    const mentor = alias(users, 'mentor');
    const student = alias(users, 'student');

    const conditions = [eq(enrollments.tenantId, params.tenantId), eq(enrollments.courseId, params.courseId)];
    if (params.status) conditions.push(eq(enrollments.status, params.status));
    if (params.search) {
      const pattern = likePattern(params.search);
      const searchCondition = or(like(student.name, pattern), like(student.email, pattern));
      if (searchCondition) conditions.push(searchCondition);
    }
    const whereClause = and(...conditions);

    const offset = (params.page - 1) * params.limit;

    const rows = await database
      .select({
        enrollmentId: enrollments.id,
        studentId: enrollments.studentId,
        studentName: student.name,
        studentEmail: student.email,
        mentorId: enrollments.mentorId,
        mentorName: mentor.name,
        classId: enrollments.classId,
        className: classes.name,
        status: enrollments.status,
        startDate: enrollments.startDate,
        endDate: enrollments.endDate,
        completedLessons: COMPLETED_LESSONS_SQL,
      })
      .from(enrollments)
      .innerJoin(student, eq(student.id, enrollments.studentId))
      .leftJoin(mentor, eq(mentor.id, enrollments.mentorId))
      .leftJoin(classes, eq(classes.id, enrollments.classId))
      .where(whereClause)
      .orderBy(desc(enrollments.createdAt), desc(enrollments.id))
      .limit(params.limit)
      .offset(offset);

    const totalResult = await database
      .select({ count: sql<number>`count(*)` })
      .from(enrollments)
      .innerJoin(student, eq(student.id, enrollments.studentId))
      .where(whereClause);

    return {
      items: rows.map((row) => ({
        ...row,
        status: row.status as EnrollmentStatus,
        completedLessons: Number(row.completedLessons ?? 0),
      })),
      totalItems: Number(totalResult[0]?.count ?? 0),
    };
  }

  async findRecord(tenantId: string, id: string): Promise<EnrollmentRecord | null> {
    const database = assertDb();
    const mentor = alias(users, 'mentor');
    const student = alias(users, 'student');

    const rows = await database
      .select({
        id: enrollments.id,
        tenantId: enrollments.tenantId,
        studentId: enrollments.studentId,
        studentName: student.name,
        studentEmail: student.email,
        courseId: enrollments.courseId,
        courseName: courses.name,
        strapiCourseId: courses.strapiCourseId,
        classId: enrollments.classId,
        className: classes.name,
        mentorId: enrollments.mentorId,
        mentorName: mentor.name,
        status: enrollments.status,
        startDate: enrollments.startDate,
        endDate: enrollments.endDate,
        createdAt: enrollments.createdAt,
        completedLessons: COMPLETED_LESSONS_SQL,
      })
      .from(enrollments)
      .innerJoin(student, eq(student.id, enrollments.studentId))
      .leftJoin(courses, eq(courses.id, enrollments.courseId))
      .leftJoin(classes, eq(classes.id, enrollments.classId))
      .leftJoin(mentor, eq(mentor.id, enrollments.mentorId))
      .where(and(eq(enrollments.tenantId, tenantId), eq(enrollments.id, id)))
      .limit(1);

    const row = rows[0];
    if (!row) return null;
    return { ...row, status: row.status as EnrollmentStatus, completedLessons: Number(row.completedLessons ?? 0) };
  }

  async updateDates(id: string, changes: UpdateEnrollmentDatesRecord): Promise<void> {
    const database = assertDb();

    const values: Partial<typeof enrollments.$inferInsert> = {};
    if (changes.startDate !== undefined) values.startDate = changes.startDate;
    if (changes.endDate !== undefined) values.endDate = changes.endDate;
    if (Object.keys(values).length === 0) return;

    await database.update(enrollments).set(values).where(eq(enrollments.id, id));
  }

  async updateMentor(id: string, mentorId: string): Promise<void> {
    const database = assertDb();

    await database.update(enrollments).set({ mentorId }).where(eq(enrollments.id, id));
  }
}
