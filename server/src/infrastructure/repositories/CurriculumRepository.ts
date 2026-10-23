import { and, asc, eq, inArray, like, sql } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { classes, classMentors, courses, enrollments, studentProgress, submissions, users } from '@/src/infrastructure/db/schema';
import { likePattern } from '@/infrastructure/repositories/UserRepository';
import { parseGradingRules } from '@/domain/grading';
import type { GradingPreset, GradingRules } from '@/domain/grading';
import type { LearningType } from '@/domain/courses';
import type {
  CourseStatus,
  CourseUsageData,
  CreateCurriculumCourseRecord,
  CurriculumCourse,
  CurriculumCourseListItem,
  CurriculumStore,
  ListCurriculumCoursesParams,
  UpdateCurriculumCourseRecord,
} from '@/domain/curriculum';

type CourseRow = typeof courses.$inferSelect;

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan CurriculumRepository.');
  }
  return db;
}

export function toCurriculumCourse(row: CourseRow): CurriculumCourse {
  return {
    id: row.id,
    tenantId: row.tenantId,
    strapiCourseId: row.strapiCourseId,
    name: row.name,
    learningType: row.learningType as LearningType,
    gradingStyle: row.gradingStyle,
    createdAt: row.createdAt,
    status: row.status as CourseStatus,
    totalLessons: row.totalLessons,
    thumbnailUrl: row.thumbnailUrl,
    gradingRules: parseGradingRules(row.gradingRules),
    updatedAt: row.updatedAt,
  };
}

export class CurriculumRepository implements CurriculumStore {
  async findById(id: string): Promise<CurriculumCourse | null> {
    const database = assertDb();
    const rows = await database.select().from(courses).where(eq(courses.id, id)).limit(1);
    const row = rows[0];
    return row ? toCurriculumCourse(row) : null;
  }

  async countByTenant(tenantId: string): Promise<number> {
    const database = assertDb();
    const rows = await database.select({ total: sql<number>`count(*)` }).from(courses).where(eq(courses.tenantId, tenantId));
    return Number(rows[0]?.total ?? 0);
  }

  async listByTenant(params: ListCurriculumCoursesParams): Promise<{ items: CurriculumCourseListItem[]; totalItems: number }> {
    const database = assertDb();

    if (params.onlyCourseIds && params.onlyCourseIds.length === 0) {
      return { items: [], totalItems: 0 };
    }

    const conditions = [eq(courses.tenantId, params.tenantId)];
    if (params.search) conditions.push(like(courses.name, likePattern(params.search)));
    if (params.status) conditions.push(eq(courses.status, params.status));
    if (params.learningType) conditions.push(eq(courses.learningType, params.learningType));
    if (params.onlyCourseIds) conditions.push(inArray(courses.id, [...params.onlyCourseIds]));
    const whereClause = and(...conditions);

    const rows = await database
      .select({
        course: courses,
        activeEnrollments: sql<number>`(select count(*) from enrollments e where e.course_id = courses.id and e.status = 'active')`,
        classCount: sql<number>`(select count(*) from classes c where c.course_id = courses.id)`,
      })
      .from(courses)
      .where(whereClause)
      .orderBy(asc(courses.name), asc(courses.id))
      .limit(params.limit)
      .offset((params.page - 1) * params.limit);

    const totalRows = await database.select({ total: sql<number>`count(*)` }).from(courses).where(whereClause);

    return {
      items: rows.map((row) => ({
        ...toCurriculumCourse(row.course),
        activeEnrollments: Number(row.activeEnrollments ?? 0),
        classCount: Number(row.classCount ?? 0),
      })),
      totalItems: Number(totalRows[0]?.total ?? 0),
    };
  }

  async create(input: CreateCurriculumCourseRecord): Promise<CurriculumCourse> {
    const database = assertDb();
    const id = randomUUID();

    await database.insert(courses).values({
      id,
      tenantId: input.tenantId,
      strapiCourseId: input.strapiCourseId,
      name: input.name,
      learningType: input.learningType,
      thumbnailUrl: input.thumbnailUrl,
      status: 'draft',
      totalLessons: 0,
    });

    return this.mustFind(id);
  }

  async update(id: string, patch: UpdateCurriculumCourseRecord): Promise<CurriculumCourse> {
    const database = assertDb();
    const values: Partial<typeof courses.$inferInsert> = {};
    if (patch.name !== undefined) values.name = patch.name;
    if (patch.learningType !== undefined) values.learningType = patch.learningType;
    if (patch.thumbnailUrl !== undefined) values.thumbnailUrl = patch.thumbnailUrl;

    if (Object.keys(values).length > 0) {
      await database.update(courses).set(values).where(eq(courses.id, id));
    }
    return this.mustFind(id);
  }

  async setStatus(id: string, status: CourseStatus): Promise<CurriculumCourse> {
    const database = assertDb();
    await database.update(courses).set({ status }).where(eq(courses.id, id));
    return this.mustFind(id);
  }

  async setTotalLessons(id: string, totalLessons: number): Promise<void> {
    const database = assertDb();
    await database.update(courses).set({ totalLessons }).where(eq(courses.id, id));
  }

  async setGradingRules(id: string, style: GradingPreset | null, rules: GradingRules): Promise<CurriculumCourse> {
    const database = assertDb();
    await database.update(courses).set({ gradingStyle: style, gradingRules: rules }).where(eq(courses.id, id));
    return this.mustFind(id);
  }

  async remove(id: string): Promise<void> {
    const database = assertDb();
    await database.delete(courses).where(eq(courses.id, id));
  }

  async listAssignedCourseIds(tenantId: string, teacherId: string): Promise<string[]> {
    const database = assertDb();

    const viaClasses = await database
      .selectDistinct({ courseId: classes.courseId })
      .from(classes)
      .leftJoin(classMentors, eq(classMentors.classId, classes.id))
      .where(and(eq(classes.tenantId, tenantId), sql`(${classMentors.mentorId} = ${teacherId} or ${classes.teacherId} = ${teacherId})`));

    const viaEnrollments = await database
      .selectDistinct({ courseId: enrollments.courseId })
      .from(enrollments)
      .where(and(eq(enrollments.tenantId, tenantId), eq(enrollments.mentorId, teacherId)));

    const ids = new Set<string>();
    for (const row of viaClasses) ids.add(row.courseId);
    for (const row of viaEnrollments) if (row.courseId) ids.add(row.courseId);
    return [...ids];
  }

  async getUsage(tenantId: string, courseId: string): Promise<CourseUsageData> {
    const database = assertDb();

    const classRows = await database
      .select({
        classId: classes.id,
        className: classes.name,
        status: classes.status,
        gradingStyle: classes.gradingStyle,
        activeStudents: sql<number>`(select count(*) from enrollments e where e.class_id = classes.id and e.status = 'active')`,
      })
      .from(classes)
      .where(and(eq(classes.tenantId, tenantId), eq(classes.courseId, courseId)))
      .orderBy(asc(classes.name), asc(classes.id));

    const classIds = classRows.map((row) => row.classId);
    const mentorsByClass = new Map<string, string[]>();
    if (classIds.length > 0) {
      const mentorRows = await database
        .select({ classId: classMentors.classId, name: users.name })
        .from(classMentors)
        .innerJoin(users, eq(users.id, classMentors.mentorId))
        .where(inArray(classMentors.classId, classIds))
        .orderBy(asc(users.name));
      for (const row of mentorRows) {
        mentorsByClass.set(row.classId, [...(mentorsByClass.get(row.classId) ?? []), row.name]);
      }
    }

    const individual = await database
      .select({ total: sql<number>`count(*)` })
      .from(enrollments)
      .where(and(eq(enrollments.tenantId, tenantId), eq(enrollments.courseId, courseId), sql`${enrollments.classId} is null`, eq(enrollments.status, 'active')));

    return {
      classes: classRows.map((row) => ({
        classId: row.classId,
        className: row.className,
        status: row.status as 'active' | 'completed',
        mentorNames: mentorsByClass.get(row.classId) ?? [],
        activeStudents: Number(row.activeStudents ?? 0),
        gradingStyle: row.gradingStyle,
      })),
      individualEnrollments: Number(individual[0]?.total ?? 0),
    };
  }

  async hasLearnerActivity(courseId: string, lessonIds?: readonly string[]): Promise<boolean> {
    const database = assertDb();
    if (lessonIds && lessonIds.length === 0) return false;

    const progressConditions = [eq(enrollments.courseId, courseId)];
    const submissionConditions = [eq(enrollments.courseId, courseId)];
    if (lessonIds) {
      progressConditions.push(inArray(studentProgress.strapiLessonId, [...lessonIds]));
      submissionConditions.push(inArray(submissions.strapiLessonId, [...lessonIds]));
    }

    const progress = await database
      .select({ id: studentProgress.id })
      .from(studentProgress)
      .innerJoin(enrollments, eq(enrollments.id, studentProgress.enrollmentId))
      .where(and(...progressConditions))
      .limit(1);
    if (progress.length > 0) return true;

    const submitted = await database
      .select({ id: submissions.id })
      .from(submissions)
      .innerJoin(enrollments, eq(enrollments.id, submissions.enrollmentId))
      .where(and(...submissionConditions))
      .limit(1);
    return submitted.length > 0;
  }

  private async mustFind(id: string): Promise<CurriculumCourse> {
    const found = await this.findById(id);
    if (!found) throw new Error('Gagal mengambil data course setelah diubah');
    return found;
  }
}
