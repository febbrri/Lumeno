import { Router } from 'express';
import { AuthController } from '@/presentation/controllers/AuthController';
import {
  loginLimiters,
  forgotPasswordLimiters,
  resetPasswordLimiters,
} from '@/presentation/middleware/rateLimitMiddleware';

const router = Router();

router.post('/login', ...loginLimiters, AuthController.login);
router.post('/forgot-password', ...forgotPasswordLimiters, AuthController.forgotPassword);
router.post('/reset-password', ...resetPasswordLimiters, AuthController.resetPassword);

export default router;
