import { Router } from 'express';
import { AuthController } from '@/presentation/controllers/AuthController';

const router = Router();

router.post('/login', AuthController.login);
router.post('/forgot-password', AuthController.forgotPassword);
router.post('/reset-password', AuthController.resetPassword);

export default router;
