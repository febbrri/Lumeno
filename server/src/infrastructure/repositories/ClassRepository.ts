import { eq, and, desc, asc, like, count, inArray, sql } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { classes, classMentors, courses, users } from '@/src/infrastructure/db/schema';
import { likePattern } from '@/infrastructure/repositories/UserRepository';
import type {
  ClassListItem,
  ClassMentorItem,
  ClassStatus,
  CreateClassRecord,
  LearningClass,
  ListClassesParams,
  UpdateClassRecord,
} from '@/domain/classes';

type ClassRow = typeof classes.$inferSelect;

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan ClassRepository.');
  }
  return db;
}

function toClass(row: ClassRow): LearningClass {
  return {
    id: row.id,
    tenantId: row.tenantId,
    courseId: row.courseId,
    name: row.name,
    status: row.status as ClassStatus,
    scheduleNote: row.scheduleNote,
    startDate: row.startDate,
    endDate: row.endDate,
    createdAt: row.createdAt,
  };
}

export class ClassRepository {
  async create(input: CreateClassRecord): Promise<LearningClass> {
    const database = assertDb();
    const id = randomUUID();

    await database.transaction(async (tx) => {
      await tx.insert(classes).values({
        id,
        tenantId: input.tenantId,
        courseId: input.courseId,
        name: input.name,
        status: 'active',
        scheduleNote: input.scheduleNote,
        startDate: input.startDate,
        endDate: input.endDate,
      });

      if (input.mentorIds.length > 0) {
        await tx.insert(classMentors).values(input.mentorIds.map((mentorId) => ({ classId: id, mentorId })));
      }
    });

    const created = await this.findById(id);
    if (!created) {
      throw new Error('Gagal mengambil data kelas setelah dibuat');
    }
    return created;
  }

  async findById(id: string): Promise<LearningClass | null> {
    const database = assertDb();

    const rows = await database.select().from(classes).where(eq(classes.id, id)).limit(1);
    const row = rows[0];
    return row ? toClass(row) : null;
  }

  async list(params: ListClassesParams): Promise<{ items: ClassListItem[]; totalItems: number }> {
    const database = assertDb();

    const conditions = [eq(classes.tenantId, params.tenantId)];
    if (params.status) conditions.push(eq(classes.status, params.status));
    if (params.courseId) conditions.push(eq(classes.courseId, params.courseId));
    if (params.search) conditions.push(like(classes.name, likePattern(params.search)));
    const whereClause = and(...conditions);

    const offset = (params.page - 1) * params.limit;

    const rows = await database
      .select({
        cls: classes,
        courseName: courses.name,
        activeStudents: sql<number>`(select count(*) from enrollments e where e.class_id = ${classes.id} and e.status = 'active')`,
        mentorCount: sql<number>`(select count(*) from class_mentors cm where cm.class_id = ${classes.id})`,
      })
      .from(classes)
      .leftJoin(courses, eq(courses.id, classes.courseId))
      .where(whereClause)
      .orderBy(desc(classes.createdAt), desc(classes.id))
      .limit(params.limit)
      .offset(offset);

    const totalResult = await database.select({ count: sql<number>`count(*)` }).from(classes).where(whereClause);

    const ids = rows.map((row) => row.cls.id);
    const namesByClass = new Map<string, string[]>();
    if (ids.length > 0) {
      const mentorRows = await database
        .select({ classId: classMentors.classId, name: users.name })
        .from(classMentors)
        .innerJoin(users, eq(users.id, classMentors.mentorId))
        .where(inArray(classMentors.classId, ids))
        .orderBy(asc(users.name));
      for (const mentor of mentorRows) {
        const names = namesByClass.get(mentor.classId) ?? [];
        names.push(mentor.name);
        namesByClass.set(mentor.classId, names);
      }
    }

    return {
      items: rows.map((row) => ({
        ...toClass(row.cls),
        courseName: row.courseName,
        mentorNames: namesByClass.get(row.cls.id) ?? [],
        mentorCount: Number(row.mentorCount ?? 0),
        activeStudents: Number(row.activeStudents ?? 0),
      })),
      totalItems: Number(totalResult[0]?.count ?? 0),
    };
  }

  async countByStatus(tenantId: string): Promise<Record<ClassStatus, number>> {
    const database = assertDb();

    const rows = await database
      .select({ status: classes.status, total: count() })
      .from(classes)
      .where(eq(classes.tenantId, tenantId))
      .groupBy(classes.status);

    const result: Record<ClassStatus, number> = { active: 0, completed: 0 };
    for (const row of rows) {
      if (row.status === 'active' || row.status === 'completed') result[row.status] = Number(row.total);
    }
    return result;
  }

  async countByCourse(tenantId: string, courseId: string): Promise<number> {
    const database = assertDb();

    const rows = await database
      .select({ total: count() })
      .from(classes)
      .where(and(eq(classes.tenantId, tenantId), eq(classes.courseId, courseId)));

    return Number(rows[0]?.total ?? 0);
  }

  async countByMentor(tenantId: string, mentorId: string): Promise<number> {
    const database = assertDb();

    const rows = await database
      .select({ total: count() })
      .from(classMentors)
      .innerJoin(classes, eq(classes.id, classMentors.classId))
      .where(and(eq(classes.tenantId, tenantId), eq(classMentors.mentorId, mentorId)));

    return Number(rows[0]?.total ?? 0);
  }

  async update(id: string, changes: UpdateClassRecord): Promise<LearningClass> {
    const database = assertDb();

    const values: Partial<typeof classes.$inferInsert> = {};
    if (changes.name !== undefined) values.name = changes.name;
    if (changes.scheduleNote !== undefined) values.scheduleNote = changes.scheduleNote;
    if (changes.startDate !== undefined) values.startDate = changes.startDate;
    if (changes.endDate !== undefined) values.endDate = changes.endDate;
    if (changes.status !== undefined) values.status = changes.status;

    if (Object.keys(values).length > 0) {
      await database.update(classes).set(values).where(eq(classes.id, id));
    }

    const updated = await this.findById(id);
    if (!updated) {
      throw new Error('Kelas tidak ditemukan setelah proses update');
    }
    return updated;
  }

  async listMentors(classId: string): Promise<ClassMentorItem[]> {
    const database = assertDb();

    const rows = await database
      .select({
        mentorId: classMentors.mentorId,
        name: users.name,
        email: users.email,
        status: users.status,
        assignedAt: classMentors.createdAt,
      })
      .from(classMentors)
      .innerJoin(users, eq(users.id, classMentors.mentorId))
      .where(eq(classMentors.classId, classId))
      .orderBy(asc(users.name), asc(users.id));

    return rows.map((row) => ({ ...row, status: row.status === 'inactive' ? 'inactive' : 'active' }));
  }

  async hasMentor(classId: string, mentorId: string): Promise<boolean> {
    const database = assertDb();

    const rows = await database
      .select({ total: count() })
      .from(classMentors)
      .where(and(eq(classMentors.classId, classId), eq(classMentors.mentorId, mentorId)));

    return Number(rows[0]?.total ?? 0) > 0;
  }

  async addMentor(classId: string, mentorId: string): Promise<void> {
    const database = assertDb();

    await database.insert(classMentors).values({ classId, mentorId });
  }

  async removeMentor(classId: string, mentorId: string): Promise<void> {
    const database = assertDb();

    await database.delete(classMentors).where(and(eq(classMentors.classId, classId), eq(classMentors.mentorId, mentorId)));
  }

  async countMentors(classId: string): Promise<number> {
    const database = assertDb();

    const rows = await database.select({ total: count() }).from(classMentors).where(eq(classMentors.classId, classId));
    return Number(rows[0]?.total ?? 0);
  }
}
