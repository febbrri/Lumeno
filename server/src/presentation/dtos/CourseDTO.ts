import { z } from 'zod';
import { LEARNING_TYPE_VALUES } from '@/domain/courses';
import { ENROLLMENT_STATUS_VALUES } from '@/domain/enrollments';

export const listCoursesQuerySchema = z.object({
  search: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const listCourseCatalogQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const listCourseEnrollmentsQuerySchema = z.object({
  status: z.enum(ENROLLMENT_STATUS_VALUES, { message: `status harus salah satu dari: ${ENROLLMENT_STATUS_VALUES.join(', ')}` }).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const registerCourseSchema = z.object({
  strapiCourseId: z
    .string({ message: 'strapiCourseId wajib diisi' })
    .trim()
    .regex(/^[A-Za-z0-9_-]{1,255}$/, 'strapiCourseId hanya boleh berisi huruf, angka, underscore, dan strip'),
  learningType: z.enum(LEARNING_TYPE_VALUES).optional(),
});

export const createCourseSchema = z.object({
  tenantId: z.string({ message: 'tenantId wajib diisi' }).uuid('tenantId harus berupa UUID yang valid'),
  strapiCourseId: z.string({ message: 'strapiCourseId wajib diisi' }).min(1, 'strapiCourseId wajib diisi'),
  name: z.string({ message: 'name wajib diisi' }).min(2, 'name minimal 2 karakter').max(255),
  learningType: z.enum(LEARNING_TYPE_VALUES).optional(),
  gradingStyle: z.string().max(50).optional().nullable(),
});
