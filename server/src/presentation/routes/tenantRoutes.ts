import { Router } from 'express';
import { TenantController } from '@/presentation/controllers/TenantController';

const router = Router();

router.post('/', TenantController.create);

export default router;