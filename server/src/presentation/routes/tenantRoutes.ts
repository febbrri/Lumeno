import { Router } from 'express';
import { TenantController } from '@/presentation/controllers/TenantController';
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
  requireRole(['super_admin']),
  TenantController.getDetail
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
  requireRole(['super_admin']),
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

export default router;
