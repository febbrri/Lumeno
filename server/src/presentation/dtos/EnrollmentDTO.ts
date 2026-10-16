import { z } from 'zod';
import { ENROLLMENT_STATUS_VALUES } from '@/domain/enrollments';

export const createEnrollmentSchema = z.object({
  tenantId: z.string({ message: 'tenantId wajib diisi' }).uuid('tenantId harus berupa UUID yang valid'),
  studentId: z.string({ message: 'studentId wajib diisi' }).uuid('studentId harus berupa UUID yang valid'),
  courseId: z.string().uuid('courseId harus berupa UUID yang valid').optional().nullable(),
  classId: z.string().uuid('classId harus berupa UUID yang valid').optional().nullable(),
  mentorId: z.string().uuid('mentorId harus berupa UUID yang valid').optional().nullable(),
});

export const createIndividualEnrollmentSchema = z.object({
  studentId: z.string({ message: 'studentId wajib diisi' }).uuid('studentId harus berupa UUID yang valid'),
  courseId: z.string({ message: 'courseId wajib diisi' }).uuid('courseId harus berupa UUID yang valid'),
  mentorId: z.string({ message: 'mentorId wajib diisi' }).uuid('mentorId harus berupa UUID yang valid'),
  startDate: z.coerce.date({ message: 'startDate harus berupa tanggal yang valid' }).nullish(),
  endDate: z.coerce.date({ message: 'endDate harus berupa tanggal yang valid' }).nullish(),
});

export const updateEnrollmentDatesSchema = z
  .object({
    startDate: z.coerce.date({ message: 'startDate harus berupa tanggal yang valid' }).nullable().optional(),
    endDate: z.coerce.date({ message: 'endDate harus berupa tanggal yang valid' }).nullable().optional(),
  })
  .refine((data) => data.startDate !== undefined || data.endDate !== undefined, {
    message: 'Minimal satu field harus diisi: startDate atau endDate',
  });

export const transferMentorSchema = z.object({
  mentorId: z.string({ message: 'mentorId wajib diisi' }).uuid('mentorId harus berupa UUID yang valid'),
});

export const updateEnrollmentStatusSchema = z.object({
  status: z.enum(ENROLLMENT_STATUS_VALUES, { message: `status harus salah satu dari: ${ENROLLMENT_STATUS_VALUES.join(', ')}` }),
});

export const listEnrollmentsQuerySchema = z.object({
  status: z.enum(ENROLLMENT_STATUS_VALUES, { message: `status harus salah satu dari: ${ENROLLMENT_STATUS_VALUES.join(', ')}` }).optional(),
  courseId: z.string().uuid('courseId harus berupa UUID yang valid').optional(),
  mentorId: z.string().uuid('mentorId harus berupa UUID yang valid').optional(),
  search: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
