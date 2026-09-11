import { Router } from 'express';
import { SubscriptionController } from '@/presentation/controllers/SubscriptionController';
import { requireAuth, requireRole, requireTenantAccess } from '@/presentation/middleware/authMiddleware';

const router = Router();





router.post('/', requireAuth, requireRole(['super_admin']), SubscriptionController.create);

router.get('/:tenantId', requireAuth, requireTenantAccess(), SubscriptionController.get);
router.patch('/:tenantId/plan', requireAuth, requireRole(['super_admin']), SubscriptionController.updatePlan);
router.patch('/:tenantId/status', requireAuth, requireRole(['super_admin']), SubscriptionController.updateStatus);

router.get('/:tenantId/overrides', requireAuth, requireTenantAccess(), SubscriptionController.listOverrides);
router.put('/:tenantId/overrides/:featureCode', requireAuth, requireRole(['super_admin']), SubscriptionController.setOverride);
router.delete('/:tenantId/overrides/:featureCode', requireAuth, requireRole(['super_admin']), SubscriptionController.removeOverride);

router.get('/:tenantId/entitlements/:featureCode', requireAuth, requireTenantAccess(), SubscriptionController.checkEntitlement);

export default router;
