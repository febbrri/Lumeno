import { Router } from 'express';
import { FeatureController } from '@/presentation/controllers/FeatureController';
import { requireAuth, requireRole } from '@/presentation/middleware/authMiddleware';

const router = Router();

router.get('/', requireAuth, requireRole(['super_admin']), FeatureController.list);
router.post('/', requireAuth, requireRole(['super_admin']), FeatureController.create);

export default router;
