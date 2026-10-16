import { Router } from 'express';
import { CourseController } from '@/presentation/controllers/CourseController';

const router = Router({ mergeParams: true });

router.get('/', CourseController.listForTenant);
router.post('/', CourseController.register);
router.get('/catalog', CourseController.catalog);
router.get('/:courseId', CourseController.overview);
router.get('/:courseId/enrollments', CourseController.enrollments);

export default router;
