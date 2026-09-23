import { z } from 'zod';

export const createEnrollmentSchema = z.object({
  tenantId: z.string({ message: 'tenantId wajib diisi' }).uuid('tenantId harus berupa UUID yang valid'),
  studentId: z.string({ message: 'studentId wajib diisi' }).uuid('studentId harus berupa UUID yang valid'),
  courseId: z.string().uuid('courseId harus berupa UUID yang valid').optional().nullable(),
  classId: z.string().uuid('classId harus berupa UUID yang valid').optional().nullable(),
  mentorId: z.string().uuid('mentorId harus berupa UUID yang valid').optional().nullable(),
});
