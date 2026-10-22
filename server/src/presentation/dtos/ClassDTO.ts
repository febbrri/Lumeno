import { z } from 'zod';
import { CLASS_STATUS_VALUES, MAX_BULK_STUDENTS, MAX_MENTORS_PER_CLASS } from '@/domain/classes';
import { ENROLLMENT_STATUS_VALUES } from '@/domain/enrollments';

const uuid = (label: string) => z.string({ message: `${label} wajib diisi` }).uuid(`${label} harus berupa UUID yang valid`);
const nameSchema = z.string({ message: 'name wajib diisi' }).trim().min(2, 'name minimal 2 karakter').max(255, 'name maksimal 255 karakter');
const scheduleNoteSchema = z.string().trim().max(255, 'scheduleNote maksimal 255 karakter');
const dateSchema = (label: string) => z.coerce.date({ message: `${label} harus berupa tanggal yang valid` });
const statusSchema = z.enum(CLASS_STATUS_VALUES, { message: `status harus salah satu dari: ${CLASS_STATUS_VALUES.join(', ')}` });

export const listClassesQuerySchema = z.object({
  status: statusSchema.optional(),
  courseId: z.string().uuid('courseId harus berupa UUID yang valid').optional(),
  search: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const createClassSchema = z.object({
  name: nameSchema,
  courseId: uuid('courseId'),
  startDate: dateSchema('startDate').nullish(),
  endDate: dateSchema('endDate').nullish(),
  scheduleNote: scheduleNoteSchema.nullish(),
  mentorIds: z.array(uuid('mentorIds')).max(MAX_MENTORS_PER_CLASS, `Maksimal ${MAX_MENTORS_PER_CLASS} mentor per kelas`).optional(),
});

export const updateClassSchema = z
  .object({
    name: nameSchema.optional(),
    startDate: dateSchema('startDate').nullable().optional(),
    endDate: dateSchema('endDate').nullable().optional(),
    scheduleNote: scheduleNoteSchema.nullable().optional(),
    status: statusSchema.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi: name, startDate, endDate, scheduleNote, atau status',
  });

export const addClassMentorSchema = z.object({
  mentorId: uuid('mentorId'),
});

export const listClassStudentsQuerySchema = z.object({
  status: z.enum(ENROLLMENT_STATUS_VALUES, { message: `status harus salah satu dari: ${ENROLLMENT_STATUS_VALUES.join(', ')}` }).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const bulkStudentsSchema = z.object({
  studentIds: z
    .array(uuid('studentIds'), { message: 'studentIds harus berupa array' })
    .min(1, 'studentIds minimal 1')
    .max(MAX_BULK_STUDENTS, `studentIds maksimal ${MAX_BULK_STUDENTS} per permintaan`),
});

export const createMilestoneSchema = z.object({
  title: z.string({ message: 'title wajib diisi' }).trim().min(2, 'title minimal 2 karakter').max(255, 'title maksimal 255 karakter'),
  description: z.string().trim().max(2000, 'description maksimal 2000 karakter').nullish(),
  dueDate: dateSchema('dueDate').nullish(),
});

export const updateMilestoneSchema = z
  .object({
    title: createMilestoneSchema.shape.title.optional(),
    description: z.string().trim().max(2000, 'description maksimal 2000 karakter').nullable().optional(),
    dueDate: dateSchema('dueDate').nullable().optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi: title, description, atau dueDate',
  });

export const reorderMilestonesSchema = z.object({
  milestoneIds: z.array(uuid('milestoneIds'), { message: 'milestoneIds harus berupa array' }).max(100),
});
