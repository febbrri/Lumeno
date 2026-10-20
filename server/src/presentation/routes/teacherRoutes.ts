import { Router } from 'express';
import { TeacherController } from '@/presentation/controllers/TeacherController';
import { requireRole } from '@/presentation/middleware/authMiddleware';
import { teacherMessageLimiter } from '@/presentation/middleware/rateLimitMiddleware';

const router = Router({ mergeParams: true });
const staff = requireRole(['tenant_admin', 'teacher']);

router.get('/overview', TeacherController.overview);

router.get('/classes', TeacherController.listClasses);
router.get('/classes/:classId', TeacherController.getClass);
router.get('/individual-students', TeacherController.listIndividual);
router.get('/enrollments/:enrollmentId', TeacherController.studentDetail);

router.get('/submissions', TeacherController.queue);
router.get('/submissions/:submissionId', TeacherController.submissionDetail);
router.put('/submissions/:submissionId/grade', staff, TeacherController.grade);

router.get('/enrollments/:enrollmentId/report', TeacherController.reportPreview);
router.put('/enrollments/:enrollmentId/report', staff, TeacherController.saveReport);
router.post('/enrollments/:enrollmentId/report/publish', staff, TeacherController.publishReport);

router.post('/students/:studentId/message', staff, teacherMessageLimiter, TeacherController.sendMessage);

export default router;
