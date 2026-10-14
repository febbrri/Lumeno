import { and, desc, eq, sql } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { activityLogs, tenants } from '@/src/infrastructure/db/schema';
import type {
  ActivityLog,
  ActivityStatus,
  CreateActivityLogInput,
  ListActivityLogsParams,
} from '@/domain/activityLogs';
import type { UserRole } from '@/domain/users';

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan ActivityLogRepository.');
  }
  return db;
}

export class ActivityLogRepository {
  async create(data: CreateActivityLogInput): Promise<void> {
    const database = assertDb();

    await database.insert(activityLogs).values({
      id: randomUUID(),
      tenantId: data.tenantId,
      userId: data.userId,
      actorName: data.actorName,
      actorEmail: data.actorEmail,
      role: data.role,
      action: data.action,
      method: data.method,
      path: data.path,
      statusCode: data.statusCode,
      status: data.status,
      message: data.message,
      ipAddress: data.ipAddress,
      userAgent: data.userAgent,
      createdAt: new Date(),
    });
  }

  async list(params: ListActivityLogsParams): Promise<{ items: ActivityLog[]; totalItems: number }> {
    const database = assertDb();

    const conditions = [];
    if (params.tenantId) conditions.push(eq(activityLogs.tenantId, params.tenantId));
    if (params.userId) conditions.push(eq(activityLogs.userId, params.userId));
    if (params.role) conditions.push(eq(activityLogs.role, params.role));
    if (params.status) conditions.push(eq(activityLogs.status, params.status));
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const offset = (params.page - 1) * params.limit;

    const rows = await database
      .select({
        id: activityLogs.id,
        tenantId: activityLogs.tenantId,
        tenantName: tenants.name,
        tenantSlug: tenants.slug,
        userId: activityLogs.userId,
        actorName: activityLogs.actorName,
        actorEmail: activityLogs.actorEmail,
        role: activityLogs.role,
        action: activityLogs.action,
        method: activityLogs.method,
        path: activityLogs.path,
        statusCode: activityLogs.statusCode,
        status: activityLogs.status,
        message: activityLogs.message,
        ipAddress: activityLogs.ipAddress,
        userAgent: activityLogs.userAgent,
        createdAt: activityLogs.createdAt,
      })
      .from(activityLogs)
      .leftJoin(tenants, eq(tenants.id, activityLogs.tenantId))
      .where(whereClause)
      .orderBy(desc(activityLogs.createdAt), desc(activityLogs.id))
      .limit(params.limit)
      .offset(offset);

    const totalResult = await database
      .select({ count: sql<number>`count(*)` })
      .from(activityLogs)
      .where(whereClause);

    return {
      items: rows.map((row) => ({
        ...row,
        role: row.role as UserRole | null,
        status: row.status as ActivityStatus,
      })),
      totalItems: Number(totalResult[0]?.count ?? 0),
    };
  }
}
