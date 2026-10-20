import { Router } from 'express';
import { ClassController } from '@/presentation/controllers/ClassController';
import { GradingOverrideController } from '@/presentation/controllers/GradingOverrideController';

const router = Router({ mergeParams: true });

router.get('/', ClassController.list);
router.post('/', ClassController.create);

router.get('/:classId', ClassController.get);
router.patch('/:classId', ClassController.update);
router.put('/:classId/grading-style', GradingOverrideController.setForClass);

router.get('/:classId/mentors', ClassController.listMentors);
router.post('/:classId/mentors', ClassController.addMentor);
router.delete('/:classId/mentors/:mentorId', ClassController.removeMentor);

router.get('/:classId/students', ClassController.listStudents);
router.post('/:classId/students/bulk-enroll', ClassController.bulkEnroll);
router.post('/:classId/students/bulk-kick', ClassController.bulkKick);

router.get('/:classId/milestones', ClassController.listMilestones);
router.post('/:classId/milestones', ClassController.createMilestone);
router.put('/:classId/milestones/order', ClassController.reorderMilestones);
router.patch('/:classId/milestones/:milestoneId', ClassController.updateMilestone);
router.delete('/:classId/milestones/:milestoneId', ClassController.removeMilestone);

export default router;
