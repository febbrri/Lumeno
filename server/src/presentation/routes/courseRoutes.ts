import { Router } from 'express';
import { CourseController } from '@/presentation/controllers/CourseController';
import { requireAuth, requireRole, requireTenantAccess } from '@/presentation/middleware/authMiddleware';

const router = Router();

router.post('/', requireAuth, requireRole(['super_admin']), requireTenantAccess('tenantId'), CourseController.create);

export default router;
