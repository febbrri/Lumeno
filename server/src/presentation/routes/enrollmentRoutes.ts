import { Router } from 'express';
import { EnrollmentController } from '@/presentation/controllers/EnrollmentController';
import { GradingOverrideController } from '@/presentation/controllers/GradingOverrideController';

const router = Router({ mergeParams: true });

router.get('/', EnrollmentController.list);
router.post('/', EnrollmentController.create);
router.get('/:enrollmentId', EnrollmentController.get);
router.patch('/:enrollmentId', EnrollmentController.updateDates);
router.post('/:enrollmentId/transfer-mentor', EnrollmentController.transferMentor);
router.patch('/:enrollmentId/status', EnrollmentController.updateStatus);
router.put('/:enrollmentId/grading-style', GradingOverrideController.setForEnrollment);

export default router;
