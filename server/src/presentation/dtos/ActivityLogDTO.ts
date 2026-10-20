import { z } from 'zod';
import { ACTIVITY_STATUS_VALUES } from '@/domain/activityLogs';

export const listActivityLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  tenantId: z.string().uuid('tenantId harus berupa UUID yang valid').optional(),
  userId: z.string().uuid('userId harus berupa UUID yang valid').optional(),
  role: z
    .enum(['super_admin', 'tenant_admin', 'curriculum', 'teacher', 'student'], {
      message: 'role harus salah satu dari: super_admin, tenant_admin, curriculum, teacher, student',
    })
    .optional(),
  status: z
    .enum(ACTIVITY_STATUS_VALUES, {
      message: `status harus salah satu dari: ${ACTIVITY_STATUS_VALUES.join(', ')}`,
    })
    .optional(),
});
