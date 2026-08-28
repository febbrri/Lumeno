import { z } from 'zod';

export const createInvoiceSchema = z.object({
  tenantId: z.string({ message: 'tenantId wajib diisi' }).uuid('tenantId harus berupa UUID yang valid'),
});

export const listInvoicesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  tenantId: z.string().uuid().optional(),
  status: z.enum(['unpaid', 'paid', 'overdue', 'canceled']).optional(),
});
