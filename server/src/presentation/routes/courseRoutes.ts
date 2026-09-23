import { Router } from 'express';
import { CourseController } from '@/presentation/controllers/CourseController';
import { requireAuth, requireTenantAccess } from '@/presentation/middleware/authMiddleware';

const router = Router();

router.post('/', requireAuth, requireTenantAccess('tenantId'), CourseController.create);

export default router;
