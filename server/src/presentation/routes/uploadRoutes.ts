import { Router } from 'express';
import { UploadController } from '@/presentation/controllers/UploadController';
import { uploadLogo } from '@/presentation/middleware/uploadMiddleware';
import { requireAuth, requireRole } from '@/presentation/middleware/authMiddleware';
import { uploadLogoLimiter } from '@/presentation/middleware/rateLimitMiddleware';

const router = Router();

router.post('/logo', requireAuth, requireRole(['super_admin', 'tenant_admin']), uploadLogoLimiter, uploadLogo, UploadController.uploadLogo);

export default router;
