import { z } from 'zod';
import { LEARNING_TYPE_VALUES } from '@/domain/courses';

export const createCourseSchema = z.object({
  tenantId: z.string({ message: 'tenantId wajib diisi' }).uuid('tenantId harus berupa UUID yang valid'),
  strapiCourseId: z.string({ message: 'strapiCourseId wajib diisi' }).min(1, 'strapiCourseId wajib diisi'),
  name: z.string({ message: 'name wajib diisi' }).min(2, 'name minimal 2 karakter').max(255),
  learningType: z.enum(LEARNING_TYPE_VALUES).optional(),
  gradingStyle: z.string().max(50).optional().nullable(),
});
