import { Router } from 'express';
import { TenantController } from '@/presentation/controllers/TenantController';
import { InvoiceController } from '@/presentation/controllers/InvoiceController';
import tenantUserRoutes from '@/presentation/routes/tenantUserRoutes';
import enrollmentRoutes from '@/presentation/routes/enrollmentRoutes';
import tenantCourseRoutes from '@/presentation/routes/tenantCourseRoutes';
import classRoutes from '@/presentation/routes/classRoutes';
import curriculumRoutes from '@/presentation/routes/curriculumRoutes';
import teacherRoutes from '@/presentation/routes/teacherRoutes';
import studentRoutes from '@/presentation/routes/studentRoutes';
import { fileRoutes, uploadRoutes } from '@/presentation/routes/tenantFileRoutes';
import { requireAuth, requireRole, requireTenantAccess } from '@/presentation/middleware/authMiddleware';
import { createTenantLimiter } from '@/presentation/middleware/rateLimitMiddleware';

const router = Router();

router.post('/', requireAuth, requireRole(['super_admin']), createTenantLimiter, TenantController.create);

router.get('/check-slug', TenantController.checkSlug);

router.get('/', requireAuth, requireRole(['super_admin']), TenantController.list);

router.get(
  '/:tenantId/profile',
  requireAuth,
  requireTenantAccess('tenantId'),
  TenantController.getProfile
);

router.get(
  '/:tenantId/detail',
  requireAuth,
  requireRole(['super_admin', 'tenant_admin']),
  requireTenantAccess('tenantId'),
  TenantController.getDetail
);

router.get(
  '/:tenantId/dashboard',
  requireAuth,
  requireRole(['super_admin', 'tenant_admin']),
  requireTenantAccess('tenantId'),
  TenantController.getDashboard
);

router.get(
  '/:tenantId/invoices',
  requireAuth,
  requireRole(['super_admin', 'tenant_admin']),
  requireTenantAccess('tenantId'),
  InvoiceController.listForTenant
);

router.patch(
  '/:tenantId/status',
  requireAuth,
  requireRole(['super_admin']),
  TenantController.updateStatus
);

router.patch(
  '/:tenantId',
  requireAuth,
  requireRole(['super_admin', 'tenant_admin']),
  requireTenantAccess('tenantId'),
  TenantController.update
);

router.post(
  '/:tenantId/staff',
  requireAuth,
  requireRole(['super_admin', 'tenant_admin']),
  requireTenantAccess('tenantId'),
  TenantController.addStaff
);

router.post(
  '/:tenantId/storage/reserve',
  requireAuth,
  requireTenantAccess('tenantId'),
  TenantController.reserveStorage
);

const tenantAdminScope = [
  requireAuth,
  requireRole(['super_admin', 'tenant_admin']),
  requireTenantAccess('tenantId'),
];

router.use('/:tenantId/users', ...tenantAdminScope, tenantUserRoutes);
router.use('/:tenantId/enrollments', ...tenantAdminScope, enrollmentRoutes);
router.use('/:tenantId/courses', ...tenantAdminScope, tenantCourseRoutes);
router.use('/:tenantId/classes', ...tenantAdminScope, classRoutes);

const authenticatedInTenant = [requireAuth, requireTenantAccess('tenantId')];

router.use(
  '/:tenantId/curriculum',
  requireAuth,
  requireRole(['super_admin', 'tenant_admin', 'curriculum', 'teacher']),
  requireTenantAccess('tenantId'),
  curriculumRoutes
);
router.use('/:tenantId/teacher', requireAuth, requireRole(['super_admin', 'tenant_admin', 'teacher']), requireTenantAccess('tenantId'), teacherRoutes);
router.use(
  '/:tenantId/student',
  requireAuth,
  requireRole(['super_admin', 'tenant_admin', 'teacher', 'student']),
  requireTenantAccess('tenantId'),
  studentRoutes
);
router.use('/:tenantId/uploads', ...authenticatedInTenant, uploadRoutes);
router.use('/:tenantId/files', ...authenticatedInTenant, fileRoutes);

export default router;
