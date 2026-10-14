import { Router } from 'express';
import { EnrollmentController } from '@/presentation/controllers/EnrollmentController';

const router = Router({ mergeParams: true });

router.get('/', EnrollmentController.list);
router.post('/', EnrollmentController.create);

export default router;
