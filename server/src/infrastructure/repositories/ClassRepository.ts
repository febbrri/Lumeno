import { eq, and, count } from 'drizzle-orm';
import { db } from '@/src/infrastructure/db/index';
import { classes } from '@/src/infrastructure/db/schema';

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan ClassRepository.');
  }
  return db;
}

export class ClassRepository {
  async countByTeacher(tenantId: string, teacherId: string): Promise<number> {
    const database = assertDb();

    const rows = await database
      .select({ total: count() })
      .from(classes)
      .where(and(eq(classes.tenantId, tenantId), eq(classes.teacherId, teacherId)));

    return Number(rows[0]?.total ?? 0);
  }
}
