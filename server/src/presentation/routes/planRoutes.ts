import { Router } from 'express';
import { PlanController } from '@/presentation/controllers/PlanController';
import { requireAuth, requireRole } from '@/presentation/middleware/authMiddleware';

const router = Router();

router.get('/', requireAuth, requireRole(['super_admin']), PlanController.list);
router.post('/', requireAuth, requireRole(['super_admin']), PlanController.create);
router.get('/:planId', requireAuth, requireRole(['super_admin']), PlanController.get);
router.patch('/:planId', requireAuth, requireRole(['super_admin']), PlanController.update);
router.patch('/:planId/status', requireAuth, requireRole(['super_admin']), PlanController.updateStatus);
router.put('/:planId/features/:featureCode', requireAuth, requireRole(['super_admin']), PlanController.setFeature);
router.delete('/:planId/features/:featureCode', requireAuth, requireRole(['super_admin']), PlanController.removeFeature);

export default router;
