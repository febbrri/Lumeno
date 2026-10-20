import { eq, and, or, like, asc, count, inArray, sql } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { users } from '@/src/infrastructure/db/schema';
import type {
  ListTenantUsersParams,
  ManagedUserRole,
  TenantUserListItem,
  UpdateUserInput,
  User,
  UserRole,
  UserStatus,
} from '@/domain/users';

const STAFF_ROLES: UserRole[] = ['tenant_admin', 'curriculum', 'teacher'];

export function likePattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, '\\$&')}%`;
}

type UserRow = typeof users.$inferSelect;

export interface UserWithPasswordHash extends User {
  passwordHash: string;
}

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan UserRepository.');
  }
  return db;
}

function toUser(row: UserRow): UserWithPasswordHash {
  return {
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    email: row.email,
    passwordHash: row.passwordHash,
    role: row.role as UserRole,
    status: row.status as UserStatus,
    createdAt: row.createdAt,
  };
}

export class UserRepository {
  async findByEmail(email: string): Promise<UserWithPasswordHash | null> {
    const database = assertDb();

    const result = await database.select().from(users).where(eq(users.email, email)).limit(1);
    const row = result[0];

    return row ? toUser(row) : null;
  }

  async findById(id: string): Promise<UserWithPasswordHash | null> {
    const database = assertDb();

    const result = await database.select().from(users).where(eq(users.id, id)).limit(1);
    const row = result[0];

    return row ? toUser(row) : null;
  }

  async updateName(id: string, name: string): Promise<void> {
    const database = assertDb();

    await database.update(users).set({ name }).where(eq(users.id, id));
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    const database = assertDb();

    await database.update(users).set({ passwordHash }).where(eq(users.id, id));
  }

  async updateProfile(id: string, input: UpdateUserInput): Promise<void> {
    const database = assertDb();

    const changes: Partial<typeof users.$inferInsert> = {};
    if (input.name !== undefined) changes.name = input.name;
    if (input.email !== undefined) changes.email = input.email;
    if (input.role !== undefined) changes.role = input.role;
    if (Object.keys(changes).length === 0) return;

    await database.update(users).set(changes).where(eq(users.id, id));
  }

  async updateStatus(id: string, status: UserStatus): Promise<void> {
    const database = assertDb();

    await database.update(users).set({ status }).where(eq(users.id, id));
  }

  async listByTenant(params: ListTenantUsersParams): Promise<{ items: TenantUserListItem[]; totalItems: number }> {
    const database = assertDb();

    const conditions = [eq(users.tenantId, params.tenantId), inArray(users.role, [...params.roles])];
    if (params.status) conditions.push(eq(users.status, params.status));
    if (params.search) {
      const pattern = likePattern(params.search);
      const searchCondition = or(like(users.name, pattern), like(users.email, pattern));
      if (searchCondition) conditions.push(searchCondition);
    }
    const whereClause = and(...conditions);

    const offset = (params.page - 1) * params.limit;

    const rows = await database
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        status: users.status,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(whereClause)
      .orderBy(asc(users.name), asc(users.id))
      .limit(params.limit)
      .offset(offset);

    const totalResult = await database.select({ count: sql<number>`count(*)` }).from(users).where(whereClause);

    return {
      items: rows.map((row) => ({
        ...row,
        role: row.role as ManagedUserRole,
        status: row.status as UserStatus,
      })),
      totalItems: Number(totalResult[0]?.count ?? 0),
    };
  }

  async findByIds(ids: string[]): Promise<UserWithPasswordHash[]> {
    if (ids.length === 0) return [];
    const database = assertDb();

    const rows = await database.select().from(users).where(inArray(users.id, ids));
    return rows.map(toUser);
  }

  async countByRole(tenantId: string, status?: UserStatus): Promise<Record<ManagedUserRole, number>> {
    const database = assertDb();

    const conditions = [eq(users.tenantId, tenantId)];
    if (status) conditions.push(eq(users.status, status));

    const rows = await database
      .select({ role: users.role, total: count() })
      .from(users)
      .where(and(...conditions))
      .groupBy(users.role);

    const result: Record<ManagedUserRole, number> = { student: 0, teacher: 0, curriculum: 0, tenant_admin: 0 };
    for (const row of rows) {
      if (row.role === 'student' || row.role === 'teacher' || row.role === 'curriculum' || row.role === 'tenant_admin') {
        result[row.role] = Number(row.total);
      }
    }
    return result;
  }

  async findAdminByTenantId(tenantId: string): Promise<UserWithPasswordHash | null> {
    const database = assertDb();

    const rows = await database
      .select()
      .from(users)
      .where(and(eq(users.tenantId, tenantId), eq(users.role, 'tenant_admin')))
      .limit(1);

    const row = rows[0];
    return row ? toUser(row) : null;
  }

  async countStaffByTenant(tenantId: string): Promise<number> {
    const database = assertDb();

    const rows = await database
      .select({ total: count() })
      .from(users)
      .where(and(eq(users.tenantId, tenantId), inArray(users.role, STAFF_ROLES)));

    return Number(rows[0]?.total ?? 0);
  }

  async create(input: {
    tenantId: string;
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
  }): Promise<UserWithPasswordHash> {
    const database = assertDb();
    const id = randomUUID();

    await database.insert(users).values({
      id,
      tenantId: input.tenantId,
      name: input.name,
      email: input.email,
      passwordHash: input.passwordHash,
      role: input.role,
    });

    const created = await this.findById(id);
    if (!created) {
      throw new Error('Gagal mengambil data user setelah dibuat');
    }
    return created;
  }
}
