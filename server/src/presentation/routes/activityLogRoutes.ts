import { Router } from 'express';
import { ActivityLogController } from '@/presentation/controllers/ActivityLogController';
import { requireAuth, requireRole } from '@/presentation/middleware/authMiddleware';

const router = Router();

router.get('/', requireAuth, requireRole(['super_admin']), ActivityLogController.list);

export default router;
