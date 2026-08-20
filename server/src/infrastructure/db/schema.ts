import {
  mysqlTable,
  varchar,
  timestamp,
  text,
  mysqlEnum,
  int,
  decimal,
  primaryKey,
} from 'drizzle-orm/mysql-core';

// ==========================================
// ENUM VALUE LISTS
// MySQL gak punya "named enum type" kayak Postgres punya (Enum tenant_status
// {...} di DBML) - di MySQL, ENUM itu melekat ke satu kolom, bukan tipe
// yang bisa dipakai ulang. Array const di bawah cuma biar satu sumber
// kebenaran & gak ada typo antar tabel yang butuh daftar value yang sama.
// ==========================================
export const TENANT_STATUS_VALUES = ['ACTIVE', 'SUSPENDED'] as const;
export const USER_ROLE_VALUES = ['super_admin', 'tenant_admin', 'teacher', 'student'] as const;
export const ENROLLMENT_STATUS_VALUES = ['active', 'completed', 'dropped'] as const;
export const SUBSCRIPTION_STATUS_VALUES = ['active', 'past_due', 'canceled', 'trial'] as const;

// ==========================================
// CORE IDENTITY & MULTI-TENANT
// ==========================================
export const tenants = mysqlTable('tenants', {
  id: varchar('id', { length: 36 }).primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull().unique(),
  logoUrl: varchar('logo_url', { length: 500 }),
  description: text('description'),
  status: mysqlEnum('status', TENANT_STATUS_VALUES).notNull().default('ACTIVE'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const users = mysqlTable('users', {
  id: varchar('id', { length: 36 }).primaryKey(),
  tenantId: varchar('tenant_id', { length: 36 })
    .references(() => tenants.id)
    .notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  role: mysqlEnum('role', USER_ROLE_VALUES).notNull().default('student'),
  createdAt: timestamp('created_at').defaultNow(),
});

// ==========================================
// SUBSCRIPTION & BILLING (SAAS CORE)
// ==========================================
export const plans = mysqlTable('plans', {
  id: varchar('id', { length: 36 }).primaryKey(),
  name: varchar('name', { length: 255 }).notNull(), // Basic, Pro, Enterprise
  price: decimal('price', { precision: 10, scale: 2 }).notNull(),
  billingCycle: varchar('billing_cycle', { length: 50 }).notNull(), // monthly | yearly
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const features = mysqlTable('features', {
  id: varchar('id', { length: 36 }).primaryKey(),
  code: varchar('code', { length: 255 }).notNull().unique(), // MAX_STUDENTS, CUSTOM_DOMAIN
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),
});

// Composite primary key (planId + featureId) - satu baris = "plan X boleh
// akses feature Y dengan limit segini". Gak butuh kolom id sendiri karena
// kombinasi plan+feature itu sendiri udah unik secara alami (gak mungkin
// ada 2 baris plan yang sama + feature yang sama).
export const planFeatures = mysqlTable(
  'plan_features',
  {
    planId: varchar('plan_id', { length: 36 })
      .references(() => plans.id)
      .notNull(),
    featureId: varchar('feature_id', { length: 36 })
      .references(() => features.id)
      .notNull(),
    // null = unlimited, angka = batas kuota, 0 = gak boleh akses sama sekali
    limitValue: int('limit_value'),
  },
  (table) => [primaryKey({ columns: [table.planId, table.featureId] })]
);

export const subscriptions = mysqlTable('subscriptions', {
  id: varchar('id', { length: 36 }).primaryKey(),
  // .unique() di sini yang bikin relasinya one-to-one: 1 tenant cuma boleh
  // punya 1 baris subscription. Tanpa .unique(), MySQL bakal ngizinin
  // tenant yang sama punya banyak baris subscription (jadi one-to-many).
  tenantId: varchar('tenant_id', { length: 36 })
    .references(() => tenants.id)
    .notNull()
    .unique(),
  planId: varchar('plan_id', { length: 36 })
    .references(() => plans.id)
    .notNull(),
  status: mysqlEnum('status', SUBSCRIPTION_STATUS_VALUES).notNull().default('trial'),
  startDate: timestamp('start_date').notNull(),
  endDate: timestamp('end_date').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// ==========================================
// LEARNING MANAGEMENT (TRANSACTIONAL)
// ==========================================
export const courses = mysqlTable('courses', {
  id: varchar('id', { length: 36 }).primaryKey(),
  tenantId: varchar('tenant_id', { length: 36 })
    .references(() => tenants.id)
    .notNull(),
  // BUKAN foreign key beneran, sengaja cuma varchar biasa. Konten course
  // (judul, materi, dst) itu tinggal di database Strapi sendiri, terpisah
  // dari database transaksional ini - jadi Drizzle gak bisa (dan gak perlu)
  // nge-enforce FK constraint nyebrang ke database lain.
  strapiCourseId: varchar('strapi_course_id', { length: 255 }).notNull(),
  name: varchar('name', { length: 255 }).notNull(), // hasil caching nama dari Strapi
  createdAt: timestamp('created_at').defaultNow(),
});

export const classes = mysqlTable('classes', {
  id: varchar('id', { length: 36 }).primaryKey(),
  tenantId: varchar('tenant_id', { length: 36 })
    .references(() => tenants.id)
    .notNull(),
  courseId: varchar('course_id', { length: 36 })
    .references(() => courses.id)
    .notNull(),
  teacherId: varchar('teacher_id', { length: 36 }).references(() => users.id), // nullable
  name: varchar('name', { length: 255 }).notNull(), // "Batch 5 - Kelas Pagi"
  startDate: timestamp('start_date'),
  endDate: timestamp('end_date'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const enrollments = mysqlTable('enrollments', {
  id: varchar('id', { length: 36 }).primaryKey(),
  tenantId: varchar('tenant_id', { length: 36 })
    .references(() => tenants.id)
    .notNull(),
  studentId: varchar('student_id', { length: 36 })
    .references(() => users.id)
    .notNull(),
  // Jalur A (self-paced, belajar mandiri) VS Jalur B (ikut kelas/cohort
  // reguler). Keduanya nullable karena cuma salah satu yang idealnya
  // keisi tergantung jalur belajarnya - lihat catatan validasi di bawah.
  courseId: varchar('course_id', { length: 36 }).references(() => courses.id),
  classId: varchar('class_id', { length: 36 }).references(() => classes.id),
  mentorId: varchar('mentor_id', { length: 36 }).references(() => users.id), // opsional, model Adaptive
  status: mysqlEnum('status', ENROLLMENT_STATUS_VALUES).notNull().default('active'),
  createdAt: timestamp('created_at').defaultNow(),
});
