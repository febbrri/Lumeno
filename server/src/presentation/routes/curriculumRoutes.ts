import { Router } from 'express';
import { CurriculumController } from '@/presentation/controllers/CurriculumController';
import { requireRole } from '@/presentation/middleware/authMiddleware';

const router = Router({ mergeParams: true });
const author = requireRole(['super_admin', 'tenant_admin', 'curriculum']);

router.get('/courses', CurriculumController.list);
router.post('/courses', author, CurriculumController.create);
router.get('/courses/:courseId', CurriculumController.get);
router.patch('/courses/:courseId', author, CurriculumController.update);
router.patch('/courses/:courseId/status', author, CurriculumController.setStatus);

router.get('/courses/:courseId/syllabus', author, CurriculumController.getSyllabus);
router.put('/courses/:courseId/syllabus/order', author, CurriculumController.reorder);
router.post('/courses/:courseId/modules', author, CurriculumController.addModule);
router.patch('/courses/:courseId/modules/:moduleId', author, CurriculumController.renameModule);
router.delete('/courses/:courseId/modules/:moduleId', author, CurriculumController.removeModule);
router.post('/courses/:courseId/modules/:moduleId/lessons', author, CurriculumController.addLesson);
router.get('/courses/:courseId/lessons/:lessonId', author, CurriculumController.getLesson);
router.patch('/courses/:courseId/lessons/:lessonId', author, CurriculumController.updateLesson);
router.delete('/courses/:courseId/lessons/:lessonId', author, CurriculumController.removeLesson);

router.get('/courses/:courseId/grading-rules', author, CurriculumController.getGradingRules);
router.put('/courses/:courseId/grading-rules', author, CurriculumController.setGradingRules);

router.get('/courses/:courseId/usage', author, CurriculumController.usage);

export default router;
