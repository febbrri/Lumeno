import { Router } from 'express';
import { CourseController } from '@/presentation/controllers/CourseController';

const router = Router({ mergeParams: true });

router.get('/', CourseController.listForTenant);

export default router;
