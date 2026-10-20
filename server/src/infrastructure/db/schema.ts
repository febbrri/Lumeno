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
  index,
  json,
  boolean,
  mediumtext,
} from 'drizzle-orm/mysql-core';

export const TENANT_STATUS_VALUES = ['ACTIVE', 'SUSPENDED'] as const;
export const ENROLLMENT_STATUS_VALUES = ['active', 'completed', 'dropped'] as const;
export const SUBSCRIPTION_STATUS_VALUES = ['active', 'past_due', 'canceled', 'trial'] as const;
export const INVOICE_STATUS_VALUES = ['unpaid', 'paid', 'overdue', 'canceled'] as const;
export const FEATURE_TYPE_VALUES = ['boolean', 'quantity', 'custom'] as const;
export const ACTIVITY_STATUS_VALUES = ['success', 'failed', 'error'] as const;
export const PLAN_STATUS_VALUES = ['active', 'inactive', 'archived'] as const;
export const CLASS_STATUS_VALUES = ['active', 'completed'] as const;
export const LEARNING_TYPE_VALUES = ['sequential', 'free_roam'] as const;
export const USER_ROLE_VALUES = ['super_admin', 'tenant_admin', 'curriculum', 'teacher', 'student'] as const;
export const USER_STATUS_VALUES = ['active', 'inactive'] as const;
export const COURSE_STATUS_VALUES = ['draft', 'published'] as const;
export const SUBMISSION_KIND_VALUES = ['quiz', 'assignment'] as const;
export const SUBMISSION_STATUS_VALUES = ['submitted', 'graded'] as const;
export const REPORT_STATUS_VALUES = ['draft', 'published'] as const;

export const tenants = mysqlTable('tenants', {
  id: varchar('id', { length: 36 }).primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull().unique(),
  logoUrl: varchar('logo_url', { length: 500 }),
  description: text('description'),
  status: mysqlEnum('status', TENANT_STATUS_VALUES).notNull().default('ACTIVE'),
  storageUsedMb: int('storage_used_mb').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow(),
});

export const roles = mysqlTable('roles', {
  id: varchar('id', { length: 36 }).primaryKey(),
  tenantId: varchar('tenant_id', { length: 36 }).references(() => tenants.id),
  name: varchar('name', { length: 50 }).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const permissions = mysqlTable('permissions', {
  id: varchar('id', { length: 36 }).primaryKey(),
  code: varchar('code', { length: 100 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),
});

export const rolePermissions = mysqlTable(
  'role_permissions',
  {
    roleId: varchar('role_id', { length: 36 })
      .references(() => roles.id)
      .notNull(),
    permissionId: varchar('permission_id', { length: 36 })
      .references(() => permissions.id)
      .notNull(),
  },
  (table) => [primaryKey({ columns: [table.roleId, table.permissionId] })]
);

export const users = mysqlTable('users', {
  id: varchar('id', { length: 36 }).primaryKey(),
  tenantId: varchar('tenant_id', { length: 36 })
    .references(() => tenants.id)
    .notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  role: mysqlEnum('role', USER_ROLE_VALUES).notNull().default('student'),
  status: mysqlEnum('status', USER_STATUS_VALUES).notNull().default('active'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const plans = mysqlTable('plans', {
  id: varchar('id', { length: 36 }).primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  price: decimal('price', { precision: 10, scale: 2 }).notNull(),
  billingCycle: varchar('billing_cycle', { length: 50 }).notNull(),
  description: text('description'),
  status: mysqlEnum('status', PLAN_STATUS_VALUES).notNull().default('active'),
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
  priceSnapshot: decimal('price_snapshot', { precision: 12, scale: 2 }).notNull(),
  billingCycleSnapshot: varchar('billing_cycle_snapshot', { length: 50 }).notNull(),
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

export const courses = mysqlTable('courses', {
  id: varchar('id', { length: 36 }).primaryKey(),
  tenantId: varchar('tenant_id', { length: 36 })
    .references(() => tenants.id)
    .notNull(),
  strapiCourseId: varchar('strapi_course_id', { length: 255 }).notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  learningType: mysqlEnum('learning_type', LEARNING_TYPE_VALUES).notNull().default('sequential'),
  gradingStyle: varchar('grading_style', { length: 50 }),
  status: mysqlEnum('status', COURSE_STATUS_VALUES).notNull().default('published'),
  totalLessons: int('total_lessons'),
  thumbnailUrl: varchar('thumbnail_url', { length: 500 }),
  gradingRules: json('grading_rules'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow().onUpdateNow(),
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
  gradingStyle: varchar('grading_style', { length: 50 }),
  status: mysqlEnum('status', CLASS_STATUS_VALUES).notNull().default('active'),
  scheduleNote: varchar('schedule_note', { length: 255 }),
  startDate: timestamp('start_date'),
  endDate: timestamp('end_date'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const classMentors = mysqlTable(
  'class_mentors',
  {
    classId: varchar('class_id', { length: 36 })
      .references(() => classes.id)
      .notNull(),
    mentorId: varchar('mentor_id', { length: 36 })
      .references(() => users.id)
      .notNull(),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.classId, table.mentorId] })]
);

export const classMilestones = mysqlTable('class_milestones', {
  id: varchar('id', { length: 36 }).primaryKey(),
  classId: varchar('class_id', { length: 36 })
    .references(() => classes.id)
    .notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  dueDate: timestamp('due_date'),
  sortOrder: int('sort_order').notNull().default(0),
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
  gradingStyle: varchar('grading_style', { length: 50 }),
  status: mysqlEnum('status', ENROLLMENT_STATUS_VALUES).notNull().default('active'),
  startDate: timestamp('start_date'),
  endDate: timestamp('end_date'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const studentProgress = mysqlTable(
  'student_progress',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    enrollmentId: varchar('enrollment_id', { length: 36 })
      .references(() => enrollments.id)
      .notNull(),
    strapiLessonId: varchar('strapi_lesson_id', { length: 255 }).notNull(),
    status: varchar('status', { length: 20 }).notNull().default('completed'),
    score: decimal('score', { precision: 5, scale: 2 }),
    feedback: text('feedback'),
    completedAt: timestamp('completed_at'),
    updatedAt: timestamp('updated_at').defaultNow().onUpdateNow(),
  },
  (table) => [
    unique('student_progress_enrollment_id_strapi_lesson_id_unique').on(table.enrollmentId, table.strapiLessonId),
    index('student_progress_enrollment_id_status_idx').on(table.enrollmentId, table.status),
  ]
);

export const submissions = mysqlTable(
  'submissions',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    tenantId: varchar('tenant_id', { length: 36 })
      .references(() => tenants.id)
      .notNull(),
    enrollmentId: varchar('enrollment_id', { length: 36 })
      .references(() => enrollments.id)
      .notNull(),
    strapiLessonId: varchar('strapi_lesson_id', { length: 255 }).notNull(),
    kind: mysqlEnum('kind', SUBMISSION_KIND_VALUES).notNull(),
    attempt: int('attempt').notNull().default(1),
    status: mysqlEnum('status', SUBMISSION_STATUS_VALUES).notNull().default('submitted'),
    answers: json('answers'),
    textContent: mediumtext('text_content'),
    url: varchar('url', { length: 1000 }),
    fileKey: varchar('file_key', { length: 255 }),
    fileName: varchar('file_name', { length: 255 }),
    fileSize: int('file_size'),
    score: decimal('score', { precision: 6, scale: 2 }),
    maxScore: decimal('max_score', { precision: 6, scale: 2 }),
    passed: boolean('passed'),
    feedback: text('feedback'),
    gradedBy: varchar('graded_by', { length: 36 }).references(() => users.id),
    submittedAt: timestamp('submitted_at').notNull().defaultNow(),
    gradedAt: timestamp('graded_at'),
  },
  (table) => [
    unique('submissions_enrollment_id_strapi_lesson_id_attempt_unique').on(
      table.enrollmentId,
      table.strapiLessonId,
      table.attempt
    ),
    index('submissions_tenant_id_status_submitted_at_idx').on(table.tenantId, table.status, table.submittedAt),
    index('submissions_enrollment_id_idx').on(table.enrollmentId),
  ]
);

export const reportCards = mysqlTable(
  'report_cards',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    tenantId: varchar('tenant_id', { length: 36 })
      .references(() => tenants.id)
      .notNull(),
    enrollmentId: varchar('enrollment_id', { length: 36 })
      .references(() => enrollments.id)
      .notNull(),
    gradingStyle: varchar('grading_style', { length: 50 }).notNull(),
    status: mysqlEnum('status', REPORT_STATUS_VALUES).notNull().default('draft'),
    finalScore: decimal('final_score', { precision: 6, scale: 2 }),
    mentorNotes: text('mentor_notes'),
    reportMetadata: json('report_metadata').notNull(),
    issuedBy: varchar('issued_by', { length: 36 }).references(() => users.id),
    publishedAt: timestamp('published_at'),
    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at').defaultNow().onUpdateNow(),
  },
  (table) => [
    unique('report_cards_enrollment_id_unique').on(table.enrollmentId),
    index('report_cards_tenant_id_status_idx').on(table.tenantId, table.status),
  ]
);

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

export const activityLogs = mysqlTable(
  'activity_logs',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    tenantId: varchar('tenant_id', { length: 36 }),
    userId: varchar('user_id', { length: 36 }),
    actorName: varchar('actor_name', { length: 255 }),
    actorEmail: varchar('actor_email', { length: 255 }),
    role: varchar('role', { length: 50 }),
    action: varchar('action', { length: 100 }).notNull(),
    method: varchar('method', { length: 10 }).notNull(),
    path: varchar('path', { length: 500 }).notNull(),
    statusCode: int('status_code').notNull(),
    status: mysqlEnum('status', ACTIVITY_STATUS_VALUES).notNull(),
    message: varchar('message', { length: 500 }),
    ipAddress: varchar('ip_address', { length: 45 }),
    userAgent: varchar('user_agent', { length: 500 }),
    createdAt: timestamp('created_at', { fsp: 3 }).notNull().defaultNow(),
  },
  (table) => [
    index('activity_logs_created_at_idx').on(table.createdAt),
    index('activity_logs_tenant_id_created_at_idx').on(table.tenantId, table.createdAt),
    index('activity_logs_role_created_at_idx').on(table.role, table.createdAt),
    index('activity_logs_status_created_at_idx').on(table.status, table.createdAt),
  ]
);
