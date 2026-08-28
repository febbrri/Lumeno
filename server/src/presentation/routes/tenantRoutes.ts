import { Router } from 'express';
import { TenantController } from '@/presentation/controllers/TenantController';
import { requireAuth, requireRole, requireTenantAccess } from '@/presentation/middleware/authMiddleware';

const router = Router();

router.post('/', TenantController.create);

router.get('/check-slug', TenantController.checkSlug);

router.get('/', requireAuth, requireRole(['super_admin']), TenantController.list);

router.get(
  '/:tenantId/profile',
  requireAuth,
  requireTenantAccess('tenantId'),
  TenantController.getProfile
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

export default router;
