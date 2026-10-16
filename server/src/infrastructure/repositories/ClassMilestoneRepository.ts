import { eq, and, asc, count, sql } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { classMilestones } from '@/src/infrastructure/db/schema';
import type { ClassMilestone, CreateMilestoneRecord, UpdateMilestoneRecord } from '@/domain/classes';

type MilestoneRow = typeof classMilestones.$inferSelect;

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan ClassMilestoneRepository.');
  }
  return db;
}

function toMilestone(row: MilestoneRow): ClassMilestone {
  return {
    id: row.id,
    classId: row.classId,
    title: row.title,
    description: row.description,
    dueDate: row.dueDate,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
  };
}

export class ClassMilestoneRepository {
  async list(classId: string): Promise<ClassMilestone[]> {
    const database = assertDb();

    const rows = await database
      .select()
      .from(classMilestones)
      .where(eq(classMilestones.classId, classId))
      .orderBy(asc(classMilestones.sortOrder), asc(classMilestones.createdAt), asc(classMilestones.id));

    return rows.map(toMilestone);
  }

  async count(classId: string): Promise<number> {
    const database = assertDb();

    const rows = await database.select({ total: count() }).from(classMilestones).where(eq(classMilestones.classId, classId));
    return Number(rows[0]?.total ?? 0);
  }

  async findById(classId: string, milestoneId: string): Promise<ClassMilestone | null> {
    const database = assertDb();

    const rows = await database
      .select()
      .from(classMilestones)
      .where(and(eq(classMilestones.classId, classId), eq(classMilestones.id, milestoneId)))
      .limit(1);

    const row = rows[0];
    return row ? toMilestone(row) : null;
  }

  async create(input: CreateMilestoneRecord): Promise<ClassMilestone> {
    const database = assertDb();
    const id = randomUUID();

    await database.transaction(async (tx) => {
      const maxResult = await tx
        .select({ max: sql<number | null>`max(${classMilestones.sortOrder})` })
        .from(classMilestones)
        .where(eq(classMilestones.classId, input.classId));
      const nextOrder = maxResult[0]?.max === null || maxResult[0]?.max === undefined ? 0 : Number(maxResult[0].max) + 1;

      await tx.insert(classMilestones).values({
        id,
        classId: input.classId,
        title: input.title,
        description: input.description,
        dueDate: input.dueDate,
        sortOrder: nextOrder,
      });
    });

    const created = await this.findById(input.classId, id);
    if (!created) {
      throw new Error('Gagal mengambil milestone setelah dibuat');
    }
    return created;
  }

  async update(classId: string, milestoneId: string, changes: UpdateMilestoneRecord): Promise<ClassMilestone> {
    const database = assertDb();

    const values: Partial<typeof classMilestones.$inferInsert> = {};
    if (changes.title !== undefined) values.title = changes.title;
    if (changes.description !== undefined) values.description = changes.description;
    if (changes.dueDate !== undefined) values.dueDate = changes.dueDate;

    if (Object.keys(values).length > 0) {
      await database
        .update(classMilestones)
        .set(values)
        .where(and(eq(classMilestones.classId, classId), eq(classMilestones.id, milestoneId)));
    }

    const updated = await this.findById(classId, milestoneId);
    if (!updated) {
      throw new Error('Milestone tidak ditemukan setelah proses update');
    }
    return updated;
  }

  async delete(classId: string, milestoneId: string): Promise<void> {
    const database = assertDb();

    await database
      .delete(classMilestones)
      .where(and(eq(classMilestones.classId, classId), eq(classMilestones.id, milestoneId)));
  }

  async reorder(classId: string, orderedIds: string[]): Promise<void> {
    const database = assertDb();

    await database.transaction(async (tx) => {
      for (const [index, milestoneId] of orderedIds.entries()) {
        await tx
          .update(classMilestones)
          .set({ sortOrder: index })
          .where(and(eq(classMilestones.classId, classId), eq(classMilestones.id, milestoneId)));
      }
    });
  }
}
