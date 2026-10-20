import { Router } from 'express';
import { StudentController } from '@/presentation/controllers/StudentController';
import { requireRole } from '@/presentation/middleware/authMiddleware';
import { quizSubmitLimiter } from '@/presentation/middleware/rateLimitMiddleware';

const router = Router({ mergeParams: true });
const studentOnly = requireRole(['student']);
const staffViewer = requireRole(['tenant_admin', 'teacher']);

router.get('/overview', studentOnly, StudentController.overview);
router.get('/reports', studentOnly, StudentController.reports);
router.get('/students/:studentId/overview', staffViewer, StudentController.overviewOfStudent);
router.get('/students/:studentId/reports', staffViewer, StudentController.reportsOfStudent);

router.get('/enrollments/:enrollmentId/room', StudentController.room);
router.get('/enrollments/:enrollmentId/lessons/:lessonId', StudentController.lesson);
router.post('/enrollments/:enrollmentId/lessons/:lessonId/complete', studentOnly, StudentController.complete);
router.post('/enrollments/:enrollmentId/lessons/:lessonId/quiz', studentOnly, quizSubmitLimiter, StudentController.submitQuiz);
router.put('/enrollments/:enrollmentId/lessons/:lessonId/submission', studentOnly, StudentController.submitAssignment);

router.get('/enrollments/:enrollmentId/grades', StudentController.grades);
router.get('/enrollments/:enrollmentId/report', StudentController.report);

export default router;
