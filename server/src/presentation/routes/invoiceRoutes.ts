import { Router } from 'express';
import { InvoiceController } from '@/presentation/controllers/InvoiceController';
import { requireAuth, requireRole } from '@/presentation/middleware/authMiddleware';

const router = Router();

router.get('/', requireAuth, requireRole(['super_admin']), InvoiceController.list);
router.post('/', requireAuth, requireRole(['super_admin']), InvoiceController.create);
router.patch('/:invoiceId/mark-paid', requireAuth, requireRole(['super_admin']), InvoiceController.markPaid);

export default router;
