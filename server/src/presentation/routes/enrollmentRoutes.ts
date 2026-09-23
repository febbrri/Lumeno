import { Router } from 'express';
import { EnrollmentController } from '@/presentation/controllers/EnrollmentController';
import { requireAuth, requireTenantAccess } from '@/presentation/middleware/authMiddleware';

const router = Router();

router.post('/', requireAuth, requireTenantAccess('tenantId'), EnrollmentController.create);

export default router;
