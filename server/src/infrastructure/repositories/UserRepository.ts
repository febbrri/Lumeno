import { eq, and, count, inArray } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { users } from '@/src/infrastructure/db/schema';
import type { User, UserRole } from '@/domain/users';

const STAFF_ROLES: UserRole[] = ['tenant_admin', 'teacher'];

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
