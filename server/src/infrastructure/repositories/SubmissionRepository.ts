import { and, asc, desc, eq, ne, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { classes, courses, enrollments, submissions, users } from '@/src/infrastructure/db/schema';
import { enrollmentScopeSql, toNumber } from '@/infrastructure/repositories/teacherScope';
import type {
  GradeInput,
  NewSubmission,
  QueueFilter,
  QueueItem,
  SubmissionContentPatch,
  SubmissionRecord,
  SubmissionStore,
  TeacherScope,
} from '@/domain/learningPorts';

type SubmissionRow = typeof submissions.$inferSelect;

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan SubmissionRepository.');
  }
  return db;
}

function toRecord(row: SubmissionRow): SubmissionRecord {
  return {
    id: row.id,
    tenantId: row.tenantId,
    enrollmentId: row.enrollmentId,
    lessonId: row.strapiLessonId,
    kind: row.kind,
    attempt: row.attempt,
    status: row.status,
    answers: row.answers ?? null,
    textContent: row.textContent,
    url: row.url,
    fileKey: row.fileKey,
    fileName: row.fileName,
    fileSize: row.fileSize,
    score: toNumber(row.score),
    maxScore: toNumber(row.maxScore),
    passed: row.passed,
    feedback: row.feedback,
    gradedBy: row.gradedBy,
    submittedAt: row.submittedAt,
    gradedAt: row.gradedAt,
  };
}

function queueConditions(
  tenantId: string,
  scope: TeacherScope,
  filter: { status?: 'submitted' | 'graded' | undefined; courseId?: string | undefined; classId?: string | undefined }
): SQL[] {
  const conditions: SQL[] = [eq(submissions.tenantId, tenantId), eq(submissions.kind, 'assignment')];
  if (filter.status) conditions.push(eq(submissions.status, filter.status));
  if (filter.courseId) conditions.push(eq(enrollments.courseId, filter.courseId));
  if (filter.classId) conditions.push(eq(enrollments.classId, filter.classId));
  const scopeCondition = enrollmentScopeSql(scope);
  if (scopeCondition) conditions.push(scopeCondition);
  return conditions;
}

export class SubmissionRepository implements SubmissionStore {
  async create(input: NewSubmission): Promise<SubmissionRecord> {
    const database = assertDb();
    const id = randomUUID();

    await database.insert(submissions).values({
      id,
      tenantId: input.tenantId,
      enrollmentId: input.enrollmentId,
      strapiLessonId: input.lessonId,
      kind: input.kind,
      attempt: input.attempt,
      status: input.status,
      answers: input.answers ?? null,
      textContent: input.textContent ?? null,
      url: input.url ?? null,
      fileKey: input.fileKey ?? null,
      fileName: input.fileName ?? null,
      fileSize: input.fileSize ?? null,
      score: input.score === undefined || input.score === null ? null : String(input.score),
      maxScore: input.maxScore === undefined || input.maxScore === null ? null : String(input.maxScore),
      passed: input.passed ?? null,
      gradedAt: input.status === 'graded' ? new Date() : null,
    });

    return this.mustFind(id);
  }

  async replaceContent(id: string, patch: SubmissionContentPatch): Promise<SubmissionRecord> {
    const database = assertDb();
    await database
      .update(submissions)
      .set({
        textContent: patch.textContent,
        url: patch.url,
        fileKey: patch.fileKey,
        fileName: patch.fileName,
        fileSize: patch.fileSize,
        submittedAt: new Date(),
      })
      .where(eq(submissions.id, id));
    return this.mustFind(id);
  }

  async applyGrade(id: string, input: GradeInput): Promise<SubmissionRecord> {
    const database = assertDb();
    await database
      .update(submissions)
      .set({
        status: 'graded',
        score: String(input.score),
        maxScore: String(input.maxScore),
        feedback: input.feedback,
        gradedBy: input.gradedBy,
        gradedAt: new Date(),
      })
      .where(eq(submissions.id, id));
    return this.mustFind(id);
  }

  async findById(tenantId: string, id: string): Promise<SubmissionRecord | null> {
    const database = assertDb();
    const rows = await database
      .select()
      .from(submissions)
      .where(and(eq(submissions.id, id), eq(submissions.tenantId, tenantId)))
      .limit(1);
    const row = rows[0];
    return row ? toRecord(row) : null;
  }

  async findByFileKey(tenantId: string, fileKey: string): Promise<SubmissionRecord | null> {
    const database = assertDb();
    const rows = await database
      .select()
      .from(submissions)
      .where(and(eq(submissions.fileKey, fileKey), eq(submissions.tenantId, tenantId)))
      .limit(1);
    const row = rows[0];
    return row ? toRecord(row) : null;
  }

  async listByEnrollment(enrollmentId: string): Promise<SubmissionRecord[]> {
    const database = assertDb();
    const rows = await database
      .select()
      .from(submissions)
      .where(eq(submissions.enrollmentId, enrollmentId))
      .orderBy(desc(submissions.submittedAt), desc(submissions.attempt));
    return rows.map(toRecord);
  }

  async listQueue(tenantId: string, scope: TeacherScope, filter: QueueFilter): Promise<{ items: QueueItem[]; total: number }> {
    const database = assertDb();
    const whereClause = and(...queueConditions(tenantId, scope, filter));
    const ordering =
      filter.status === 'graded'
        ? [desc(submissions.gradedAt), asc(submissions.id)]
        : [asc(submissions.submittedAt), asc(submissions.id)];

    const rows = await database
      .select({
        id: submissions.id,
        enrollmentId: submissions.enrollmentId,
        studentId: enrollments.studentId,
        studentName: users.name,
        courseId: enrollments.courseId,
        courseName: courses.name,
        strapiCourseId: courses.strapiCourseId,
        classId: enrollments.classId,
        className: classes.name,
        lessonId: submissions.strapiLessonId,
        attempt: submissions.attempt,
        status: submissions.status,
        submittedAt: submissions.submittedAt,
        gradedAt: submissions.gradedAt,
        score: submissions.score,
        maxScore: submissions.maxScore,
      })
      .from(submissions)
      .innerJoin(enrollments, eq(enrollments.id, submissions.enrollmentId))
      .innerJoin(users, eq(users.id, enrollments.studentId))
      .leftJoin(courses, eq(courses.id, enrollments.courseId))
      .leftJoin(classes, eq(classes.id, enrollments.classId))
      .where(whereClause)
      .orderBy(...ordering)
      .limit(filter.limit)
      .offset((filter.page - 1) * filter.limit);

    const totalRows = await database
      .select({ total: sql<number>`count(*)` })
      .from(submissions)
      .innerJoin(enrollments, eq(enrollments.id, submissions.enrollmentId))
      .where(whereClause);

    return {
      items: rows.map((row) => ({ ...row, score: toNumber(row.score), maxScore: toNumber(row.maxScore) })),
      total: Number(totalRows[0]?.total ?? 0),
    };
  }

  async findNextPending(
    tenantId: string,
    scope: TeacherScope,
    filter: Pick<QueueFilter, 'courseId' | 'classId'>,
    excludeId: string
  ): Promise<string | null> {
    const database = assertDb();
    const conditions = queueConditions(tenantId, scope, { ...filter, status: 'submitted' });
    conditions.push(ne(submissions.id, excludeId));

    const rows = await database
      .select({ id: submissions.id })
      .from(submissions)
      .innerJoin(enrollments, eq(enrollments.id, submissions.enrollmentId))
      .where(and(...conditions))
      .orderBy(asc(submissions.submittedAt), asc(submissions.id))
      .limit(1);
    return rows[0]?.id ?? null;
  }

  async countPending(tenantId: string, scope: TeacherScope): Promise<number> {
    const database = assertDb();
    const rows = await database
      .select({ total: sql<number>`count(*)` })
      .from(submissions)
      .innerJoin(enrollments, eq(enrollments.id, submissions.enrollmentId))
      .where(and(...queueConditions(tenantId, scope, { status: 'submitted' })));
    return Number(rows[0]?.total ?? 0);
  }

  async listRecentFeedback(tenantId: string, studentId: string, limit: number): Promise<SubmissionRecord[]> {
    const database = assertDb();
    const rows = await database
      .select({ submission: submissions })
      .from(submissions)
      .innerJoin(enrollments, eq(enrollments.id, submissions.enrollmentId))
      .where(
        and(
          eq(submissions.tenantId, tenantId),
          eq(enrollments.studentId, studentId),
          eq(submissions.status, 'graded'),
          eq(submissions.kind, 'assignment'),
          sql`${submissions.feedback} is not null`
        )
      )
      .orderBy(desc(submissions.gradedAt))
      .limit(limit);
    return rows.map((row) => toRecord(row.submission));
  }

  private async mustFind(id: string): Promise<SubmissionRecord> {
    const database = assertDb();
    const rows = await database.select().from(submissions).where(eq(submissions.id, id)).limit(1);
    const row = rows[0];
    if (!row) throw new Error('Gagal mengambil data submission');
    return toRecord(row);
  }
}
