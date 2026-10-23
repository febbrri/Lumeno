import { and, asc, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import { db } from '@/src/infrastructure/db/index';
import { classMentors, classMilestones, classes, courses, enrollments, users } from '@/src/infrastructure/db/schema';
import { classScopeSql, enrollmentScopeSql, toDate } from '@/infrastructure/repositories/teacherScope';
import { parseGradingRules } from '@/domain/grading';
import type { LearningType } from '@/domain/courses';
import type { CourseStatus } from '@/domain/curriculum';
import type { EnrollmentStatus } from '@/domain/enrollments';
import type {
  EnrollmentContext,
  LearningContextStore,
  MilestoneDue,
  ScopeClassRow,
  ScopeEnrollmentFilter,
  ScopeEnrollmentRow,
  TeacherScope,
} from '@/domain/learningPorts';

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan LearningContextRepository.');
  }
  return db;
}

const student = alias(users, 'student');
const mentor = alias(users, 'mentor');

const contextSelect = {
  id: enrollments.id,
  tenantId: enrollments.tenantId,
  status: enrollments.status,
  studentId: enrollments.studentId,
  studentName: student.name,
  studentEmail: student.email,
  courseId: enrollments.courseId,
  courseName: courses.name,
  strapiCourseId: courses.strapiCourseId,
  courseStatus: courses.status,
  learningType: courses.learningType,
  courseGradingStyle: courses.gradingStyle,
  courseGradingRules: courses.gradingRules,
  enrollmentGradingStyle: enrollments.gradingStyle,
  classId: enrollments.classId,
  className: classes.name,
  classGradingStyle: classes.gradingStyle,
  classTeacherId: classes.teacherId,
  mentorId: enrollments.mentorId,
  mentorName: mentor.name,
};

type ContextRow = {
  id: string;
  tenantId: string;
  status: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  courseId: string | null;
  courseName: string | null;
  strapiCourseId: string | null;
  courseStatus: string | null;
  learningType: string | null;
  courseGradingStyle: string | null;
  courseGradingRules: unknown;
  enrollmentGradingStyle: string | null;
  classId: string | null;
  className: string | null;
  classGradingStyle: string | null;
  classTeacherId: string | null;
  mentorId: string | null;
  mentorName: string | null;
};

function toContext(row: ContextRow, classMentorIds: string[]): EnrollmentContext {
  const mentorIds = new Set(classMentorIds);
  if (row.classTeacherId) mentorIds.add(row.classTeacherId);
  return {
    id: row.id,
    tenantId: row.tenantId,
    status: row.status as EnrollmentStatus,
    studentId: row.studentId,
    studentName: row.studentName,
    studentEmail: row.studentEmail,
    courseId: row.courseId,
    courseName: row.courseName,
    strapiCourseId: row.strapiCourseId,
    courseStatus: row.courseStatus as CourseStatus | null,
    learningType: row.learningType as LearningType | null,
    courseGradingStyle: row.courseGradingStyle,
    courseGradingRules: parseGradingRules(row.courseGradingRules),
    enrollmentGradingStyle: row.enrollmentGradingStyle,
    classId: row.classId,
    className: row.className,
    classGradingStyle: row.classGradingStyle,
    mentorId: row.mentorId,
    mentorName: row.mentorName,
    classMentorIds: [...mentorIds],
  };
}

async function attachMentors(rows: ContextRow[]): Promise<EnrollmentContext[]> {
  const database = assertDb();
  const classIds = [...new Set(rows.map((row) => row.classId).filter((id): id is string => id !== null))];
  const mentorsByClass = new Map<string, string[]>();

  if (classIds.length > 0) {
    const mentorRows = await database
      .select({ classId: classMentors.classId, mentorId: classMentors.mentorId })
      .from(classMentors)
      .where(inArray(classMentors.classId, classIds));
    for (const row of mentorRows) {
      mentorsByClass.set(row.classId, [...(mentorsByClass.get(row.classId) ?? []), row.mentorId]);
    }
  }

  return rows.map((row) => toContext(row, row.classId ? (mentorsByClass.get(row.classId) ?? []) : []));
}

const COMPLETED_SQL = sql<number>`(select count(*) from student_progress sp where sp.enrollment_id = enrollments.id and sp.status = 'completed')`;
const LAST_PROGRESS_SQL = sql<Date | null>`(select max(sp.updated_at) from student_progress sp where sp.enrollment_id = enrollments.id)`;
const LAST_SUBMISSION_SQL = sql<Date | null>`(select max(sb.submitted_at) from submissions sb where sb.enrollment_id = enrollments.id)`;
const FAILED_QUIZZES_SQL = sql<number>`(
  select count(distinct sq.strapi_lesson_id) from submissions sq
  where sq.enrollment_id = enrollments.id and sq.kind = 'quiz' and sq.passed = 0
    and not exists (
      select 1 from submissions sq2
      where sq2.enrollment_id = enrollments.id and sq2.strapi_lesson_id = sq.strapi_lesson_id and sq2.passed = 1
    )
)`;
const PENDING_FOR_ENROLLMENT_SQL = sql<number>`(select count(*) from submissions sg where sg.enrollment_id = enrollments.id and sg.kind = 'assignment' and sg.status = 'submitted')`;

export class LearningContextRepository implements LearningContextStore {
  async findEnrollment(tenantId: string, enrollmentId: string): Promise<EnrollmentContext | null> {
    const database = assertDb();
    const rows = await database
      .select(contextSelect)
      .from(enrollments)
      .innerJoin(student, eq(student.id, enrollments.studentId))
      .leftJoin(courses, eq(courses.id, enrollments.courseId))
      .leftJoin(classes, eq(classes.id, enrollments.classId))
      .leftJoin(mentor, eq(mentor.id, enrollments.mentorId))
      .where(and(eq(enrollments.id, enrollmentId), eq(enrollments.tenantId, tenantId)))
      .limit(1);

    if (rows.length === 0) return null;
    const [context] = await attachMentors(rows as ContextRow[]);
    return context ?? null;
  }

  async listStudentEnrollments(tenantId: string, studentId: string): Promise<EnrollmentContext[]> {
    const database = assertDb();
    const rows = await database
      .select(contextSelect)
      .from(enrollments)
      .innerJoin(student, eq(student.id, enrollments.studentId))
      .leftJoin(courses, eq(courses.id, enrollments.courseId))
      .leftJoin(classes, eq(classes.id, enrollments.classId))
      .leftJoin(mentor, eq(mentor.id, enrollments.mentorId))
      .where(and(eq(enrollments.tenantId, tenantId), eq(enrollments.studentId, studentId), inArray(enrollments.status, ['active', 'completed'])))
      .orderBy(desc(enrollments.createdAt), asc(enrollments.id));

    return attachMentors(rows as ContextRow[]);
  }

  async listScopeEnrollments(tenantId: string, scope: TeacherScope, filter: ScopeEnrollmentFilter): Promise<ScopeEnrollmentRow[]> {
    const database = assertDb();

    const conditions: SQL[] = [eq(enrollments.tenantId, tenantId)];
    if (filter.status) conditions.push(eq(enrollments.status, filter.status));
    if (filter.classId) conditions.push(eq(enrollments.classId, filter.classId));
    if (filter.courseId) conditions.push(eq(enrollments.courseId, filter.courseId));
    if (filter.individualOnly) conditions.push(sql`${enrollments.classId} is null`);
    const scopeCondition = enrollmentScopeSql(scope);
    if (scopeCondition) conditions.push(scopeCondition);

    const rows = await database
      .select({
        enrollmentId: enrollments.id,
        studentId: enrollments.studentId,
        studentName: student.name,
        studentEmail: student.email,
        courseId: enrollments.courseId,
        courseName: courses.name,
        totalLessons: courses.totalLessons,
        classId: enrollments.classId,
        className: classes.name,
        status: enrollments.status,
        startDate: enrollments.startDate,
        createdAt: enrollments.createdAt,
        completedLessons: COMPLETED_SQL,
        lastProgressAt: LAST_PROGRESS_SQL,
        lastSubmissionAt: LAST_SUBMISSION_SQL,
        failedQuizzes: FAILED_QUIZZES_SQL,
        pendingGrading: PENDING_FOR_ENROLLMENT_SQL,
      })
      .from(enrollments)
      .innerJoin(student, eq(student.id, enrollments.studentId))
      .leftJoin(courses, eq(courses.id, enrollments.courseId))
      .leftJoin(classes, eq(classes.id, enrollments.classId))
      .where(and(...conditions))
      .orderBy(asc(student.name), asc(enrollments.id));

    return rows.map((row) => {
      const progressAt = toDate(row.lastProgressAt);
      const submissionAt = toDate(row.lastSubmissionAt);
      const lastActivityAt = progressAt && submissionAt ? (progressAt > submissionAt ? progressAt : submissionAt) : (progressAt ?? submissionAt);
      return {
        enrollmentId: row.enrollmentId,
        studentId: row.studentId,
        studentName: row.studentName,
        studentEmail: row.studentEmail,
        courseId: row.courseId,
        courseName: row.courseName,
        totalLessons: row.totalLessons,
        classId: row.classId,
        className: row.className,
        status: row.status as EnrollmentStatus,
        startDate: row.startDate,
        createdAt: row.createdAt,
        completedLessons: Number(row.completedLessons ?? 0),
        lastActivityAt,
        failedQuizzes: Number(row.failedQuizzes ?? 0),
        pendingGrading: Number(row.pendingGrading ?? 0),
      };
    });
  }

  async listScopeClasses(tenantId: string, scope: TeacherScope): Promise<ScopeClassRow[]> {
    const database = assertDb();

    const conditions: SQL[] = [eq(classes.tenantId, tenantId)];
    const scopeCondition = classScopeSql(scope);
    if (scopeCondition) conditions.push(scopeCondition);

    const rows = await database
      .select({
        id: classes.id,
        name: classes.name,
        courseId: classes.courseId,
        courseName: courses.name,
        totalLessons: courses.totalLessons,
        status: classes.status,
        scheduleNote: classes.scheduleNote,
        startDate: classes.startDate,
        endDate: classes.endDate,
        activeStudents: sql<number>`(select count(*) from enrollments en where en.class_id = classes.id and en.status = 'active')`,
        pendingGrading: sql<number>`(select count(*) from submissions sb join enrollments en2 on en2.id = sb.enrollment_id where en2.class_id = classes.id and sb.kind = 'assignment' and sb.status = 'submitted')`,
      })
      .from(classes)
      .leftJoin(courses, eq(courses.id, classes.courseId))
      .where(and(...conditions))
      .orderBy(asc(classes.status), asc(classes.name), asc(classes.id));

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      courseId: row.courseId,
      courseName: row.courseName,
      totalLessons: row.totalLessons,
      status: row.status as 'active' | 'completed',
      scheduleNote: row.scheduleNote,
      startDate: row.startDate,
      endDate: row.endDate,
      activeStudents: Number(row.activeStudents ?? 0),
      pendingGrading: Number(row.pendingGrading ?? 0),
    }));
  }

  async listUpcomingMilestones(tenantId: string, classIds: readonly string[], from: Date, limit: number): Promise<MilestoneDue[]> {
    if (classIds.length === 0) return [];
    const database = assertDb();

    const rows = await database
      .select({
        id: classMilestones.id,
        classId: classMilestones.classId,
        className: classes.name,
        title: classMilestones.title,
        dueDate: classMilestones.dueDate,
      })
      .from(classMilestones)
      .innerJoin(classes, eq(classes.id, classMilestones.classId))
      .where(and(eq(classes.tenantId, tenantId), inArray(classMilestones.classId, [...classIds]), gte(classMilestones.dueDate, from)))
      .orderBy(asc(classMilestones.dueDate), asc(classMilestones.id))
      .limit(limit);

    return rows.flatMap((row) => (row.dueDate ? [{ id: row.id, classId: row.classId, className: row.className, title: row.title, dueDate: row.dueDate }] : []));
  }
}
