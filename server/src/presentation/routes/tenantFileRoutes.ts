import { Router } from 'express';
import { FileController } from '@/presentation/controllers/FileController';
import { requireRole } from '@/presentation/middleware/authMiddleware';
import { uploadFileLimiter } from '@/presentation/middleware/rateLimitMiddleware';
import { uploadPrivateFile, uploadPublicImage } from '@/presentation/middleware/learningUploadMiddleware';

const author = requireRole(['super_admin', 'tenant_admin', 'curriculum']);

export const uploadRoutes = Router({ mergeParams: true });
uploadRoutes.post('/materials', author, uploadFileLimiter, ...uploadPrivateFile('materials'), FileController.uploadMaterial);
uploadRoutes.post('/images', author, uploadFileLimiter, ...uploadPublicImage(), FileController.uploadImage);
uploadRoutes.post('/submissions', requireRole(['student']), uploadFileLimiter, ...uploadPrivateFile('submissions'), FileController.uploadSubmission);

export const fileRoutes = Router({ mergeParams: true });
fileRoutes.get('/materials/:key', FileController.downloadMaterial);
fileRoutes.get('/submissions/:ownerId/:key', FileController.downloadSubmission);
