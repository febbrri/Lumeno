import { and, desc, eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { classes, courses, enrollments, reportCards } from '@/src/infrastructure/db/schema';
import { toNumber } from '@/infrastructure/repositories/teacherScope';
import type { PublishedReportListItem, ReportRecord, ReportStore, SaveReportDraftInput } from '@/domain/learningPorts';

type ReportRow = typeof reportCards.$inferSelect;

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan ReportCardRepository.');
  }
  return db;
}

function toRecord(row: ReportRow): ReportRecord {
  const metadata = typeof row.reportMetadata === 'object' && row.reportMetadata !== null && !Array.isArray(row.reportMetadata)
    ? (row.reportMetadata as Record<string, unknown>)
    : {};
  return {
    id: row.id,
    tenantId: row.tenantId,
    enrollmentId: row.enrollmentId,
    gradingStyle: row.gradingStyle,
    status: row.status,
    finalScore: toNumber(row.finalScore),
    mentorNotes: row.mentorNotes,
    metadata,
    issuedBy: row.issuedBy,
    publishedAt: row.publishedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class ReportCardRepository implements ReportStore {
  async findByEnrollment(enrollmentId: string): Promise<ReportRecord | null> {
    const database = assertDb();
    const rows = await database.select().from(reportCards).where(eq(reportCards.enrollmentId, enrollmentId)).limit(1);
    const row = rows[0];
    return row ? toRecord(row) : null;
  }

  async saveDraft(input: SaveReportDraftInput): Promise<ReportRecord> {
    const database = assertDb();
    const existing = await this.findByEnrollment(input.enrollmentId);

    const values = {
      gradingStyle: input.gradingStyle,
      finalScore: input.finalScore === null ? null : String(input.finalScore),
      mentorNotes: input.mentorNotes,
      reportMetadata: input.metadata,
      issuedBy: input.issuedBy,
    };

    if (existing) {
      await database.update(reportCards).set(values).where(eq(reportCards.id, existing.id));
      return this.mustFind(existing.id);
    }

    const id = randomUUID();
    await database.insert(reportCards).values({ id, tenantId: input.tenantId, enrollmentId: input.enrollmentId, status: 'draft', ...values });
    return this.mustFind(id);
  }

  async publish(id: string, input: { issuedBy: string; finalScore: number | null; metadata: Record<string, unknown> }): Promise<ReportRecord> {
    const database = assertDb();
    await database
      .update(reportCards)
      .set({
        status: 'published',
        publishedAt: new Date(),
        issuedBy: input.issuedBy,
        finalScore: input.finalScore === null ? null : String(input.finalScore),
        reportMetadata: input.metadata,
      })
      .where(eq(reportCards.id, id));
    return this.mustFind(id);
  }

  async listPublishedForStudent(tenantId: string, studentId: string): Promise<PublishedReportListItem[]> {
    const database = assertDb();
    const rows = await database
      .select({ report: reportCards, courseName: courses.name, className: classes.name })
      .from(reportCards)
      .innerJoin(enrollments, eq(enrollments.id, reportCards.enrollmentId))
      .leftJoin(courses, eq(courses.id, enrollments.courseId))
      .leftJoin(classes, eq(classes.id, enrollments.classId))
      .where(and(eq(reportCards.tenantId, tenantId), eq(enrollments.studentId, studentId), eq(reportCards.status, 'published')))
      .orderBy(desc(reportCards.publishedAt));

    return rows.map((row) => ({ ...toRecord(row.report), courseName: row.courseName, className: row.className }));
  }

  private async mustFind(id: string): Promise<ReportRecord> {
    const database = assertDb();
    const rows = await database.select().from(reportCards).where(eq(reportCards.id, id)).limit(1);
    const row = rows[0];
    if (!row) throw new Error('Gagal mengambil data rapor');
    return toRecord(row);
  }
}
