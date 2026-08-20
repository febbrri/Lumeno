import { Router } from 'express';
import { DashboardController } from '@/presentation/controllers/DashboardController';
import { requireAuth, requireRole } from '@/presentation/middleware/authMiddleware';

const router = Router();

router.get('/stats', requireAuth, requireRole(['super_admin']), DashboardController.getStats);

export default router;
