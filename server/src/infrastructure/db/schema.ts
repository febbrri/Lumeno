import { mysqlTable, varchar, timestamp } from 'drizzle-orm/mysql-core';
import { sql } from 'drizzle-orm';

// Tabel Tenants (Academy)
export const tenants = mysqlTable('tenants', {
  id: varchar('id', { length: 36 }).primaryKey().default(sql`(UUID())`),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull().unique(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Tabel Users
export const users = mysqlTable('users', {
  id: varchar('id', { length: 36 }).primaryKey().default(sql`(UUID())`),
  tenantId: varchar('tenant_id', { length: 36 })
    .references(() => tenants.id)
    .notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  role: varchar('role', { length: 50 }).notNull().default('student'), // super_admin, tenant_admin, student
  createdAt: timestamp('created_at').defaultNow(),
});