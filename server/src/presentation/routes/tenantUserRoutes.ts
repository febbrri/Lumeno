import { Router } from 'express';
import { TenantUserController } from '@/presentation/controllers/TenantUserController';
import { createTenantUserLimiter } from '@/presentation/middleware/rateLimitMiddleware';

const router = Router({ mergeParams: true });

router.get('/', TenantUserController.list);
router.post('/', createTenantUserLimiter, TenantUserController.create);
router.get('/:userId', TenantUserController.get);
router.patch('/:userId', TenantUserController.update);
router.post('/:userId/reset-password', TenantUserController.resetPassword);
router.patch('/:userId/status', TenantUserController.updateStatus);

export default router;
