import { Router } from 'express';
import { ProfileController } from '@/presentation/controllers/ProfileController';
import { requireAuth } from '@/presentation/middleware/authMiddleware';
import { changePasswordLimiter } from '@/presentation/middleware/rateLimitMiddleware';

const router = Router();

router.get('/', requireAuth, ProfileController.get);
router.patch('/', requireAuth, ProfileController.update);
router.patch('/password', requireAuth, changePasswordLimiter, ProfileController.changePassword);

export default router;
