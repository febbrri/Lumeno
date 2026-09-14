import {
  mysqlTable,
  varchar,
  timestamp,
  text,
  mysqlEnum,
  int,
  decimal,
  primaryKey,
  unique,
} from 'drizzle-orm/mysql-core';

// ==========================================
// ENUM VALUE LISTS
// ==========================================
export const TENANT_STATUS_VALUES = ['ACTIVE', 'SUSPENDED'] as const;
export const USER_ROLE_VALUES = ['super_admin', 'tenant_admin', 'teacher', 'student'] as const;
export const ENROLLMENT_STATUS_VALUES = ['active', 'completed', 'dropped'] as const;
export const SUBSCRIPTION_STATUS_VALUES = ['active', 'past_due', 'canceled', 'trial'] as const;
export const INVOICE_STATUS_VALUES = ['unpaid', 'paid', 'overdue', 'canceled'] as const;
export const FEATURE_TYPE_VALUES = ['boolean', 'quantity', 'custom'] as const;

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
  name: varchar('name', { length: 255 }).notNull(), 
  price: decimal('price', { precision: 10, scale: 2 }).notNull(),
  billingCycle: varchar('billing_cycle', { length: 50 }).notNull(), 
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const features = mysqlTable('features', {
  id: varchar('id', { length: 36 }).primaryKey(),
  code: varchar('code', { length: 255 }).notNull().unique(), 
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),
  type: mysqlEnum('type', FEATURE_TYPE_VALUES).notNull().default('boolean'),
});

export const planFeatures = mysqlTable(
  'plan_features',
  {
    planId: varchar('plan_id', { length: 36 })
      .references(() => plans.id)
      .notNull(),
    featureId: varchar('feature_id', { length: 36 })
      .references(() => features.id)
      .notNull(),
    value: varchar('value', { length: 500 }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.planId, table.featureId] })]
);

export const subscriptions = mysqlTable('subscriptions', {
  id: varchar('id', { length: 36 }).primaryKey(),
  tenantId: varchar('tenant_id', { length: 36 })
    .references(() => tenants.id)
    .notNull()
    .unique(),
  planId: varchar('plan_id', { length: 36 })
    .references(() => plans.id)
    .notNull(),
  status: mysqlEnum('status', SUBSCRIPTION_STATUS_VALUES).notNull().default('trial'),
  priceSnapshot: decimal('price_snapshot', { precision: 10, scale: 2 }),
  billingCycleSnapshot: varchar('billing_cycle_snapshot', { length: 50 }),
  startDate: timestamp('start_date').notNull(),
  endDate: timestamp('end_date').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const subscriptionOverrides = mysqlTable(
  'subscription_overrides',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    subscriptionId: varchar('subscription_id', { length: 36 })
      .references(() => subscriptions.id)
      .notNull(),
    featureId: varchar('feature_id', { length: 36 })
      .references(() => features.id)
      .notNull(),
    value: varchar('value', { length: 500 }).notNull(),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [
    unique('subscription_overrides_subscription_id_feature_id_unique').on(
      table.subscriptionId,
      table.featureId
    ),
  ]
);

// ==========================================
// LEARNING MANAGEMENT (TRANSACTIONAL)
// ==========================================
export const courses = mysqlTable('courses', {
  id: varchar('id', { length: 36 }).primaryKey(),
  tenantId: varchar('tenant_id', { length: 36 })
    .references(() => tenants.id)
    .notNull(),
  strapiCourseId: varchar('strapi_course_id', { length: 255 }).notNull(),
  name: varchar('name', { length: 255 }).notNull(), 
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
  teacherId: varchar('teacher_id', { length: 36 }).references(() => users.id), 
  name: varchar('name', { length: 255 }).notNull(), 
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
  courseId: varchar('course_id', { length: 36 }).references(() => courses.id),
  classId: varchar('class_id', { length: 36 }).references(() => classes.id),
  mentorId: varchar('mentor_id', { length: 36 }).references(() => users.id), 
  status: mysqlEnum('status', ENROLLMENT_STATUS_VALUES).notNull().default('active'),
  createdAt: timestamp('created_at').defaultNow(),
});

// ==========================================
// FORGOT PASSWORD
// ==========================================
export const passwordResetTokens = mysqlTable('password_reset_tokens', {
  id: varchar('id', { length: 36 }).primaryKey(),
  userId: varchar('user_id', { length: 36 })
    .references(() => users.id)
    .notNull(),
  otpHash: varchar('otp_hash', { length: 255 }).notNull(),
  attempts: int('attempts').notNull().default(0),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

// ==========================================
// INVOICE
// ==========================================
export const invoices = mysqlTable('invoices', {
  id: varchar('id', { length: 36 }).primaryKey(),
  tenantId: varchar('tenant_id', { length: 36 })
    .references(() => tenants.id)
    .notNull(),
  subscriptionId: varchar('subscription_id', { length: 36 }).references(() => subscriptions.id),
  invoiceNumber: varchar('invoice_number', { length: 50 }).notNull().unique(),
  amount: decimal('amount', { precision: 12, scale: 2 }).notNull(),
  status: mysqlEnum('status', INVOICE_STATUS_VALUES).notNull().default('unpaid'),
  issuedAt: timestamp('issued_at').defaultNow(),
  dueDate: timestamp('due_date').notNull(),
  paidAt: timestamp('paid_at'),
});