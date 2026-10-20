import { z } from 'zod';

const uuidParam = z.string().uuid('ID harus berupa UUID yang valid');

export const contentLessonParam = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/, 'ID lesson tidak valid');
export { uuidParam };

export const quizSubmitSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string({ message: 'questionId wajib diisi' }).min(1).max(40),
        optionIds: z.array(z.string().min(1).max(40)).max(10, 'Terlalu banyak pilihan pada satu soal'),
      })
    )
    .max(100, 'Terlalu banyak jawaban'),
});

export const assignmentSubmitSchema = z.object({
  text: z.string().max(50_000, 'Jawaban teks maksimal 50.000 karakter').optional(),
  url: z.string().trim().max(1000, 'Tautan maksimal 1000 karakter').optional(),
  fileKey: z.string().max(120).optional(),
  fileName: z.string().trim().max(255).optional(),
  fileSize: z.number().int().min(0).max(100 * 1024 * 1024).optional(),
});

export const queueQuerySchema = z.object({
  status: z.enum(['submitted', 'graded'], { message: 'status harus salah satu dari: submitted, graded' }).optional(),
  courseId: z.string().uuid('courseId harus berupa UUID yang valid').optional(),
  classId: z.string().uuid('classId harus berupa UUID yang valid').optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const queueFilterSchema = z.object({
  courseId: z.string().uuid('courseId harus berupa UUID yang valid').optional(),
  classId: z.string().uuid('classId harus berupa UUID yang valid').optional(),
});

export const gradeSubmissionSchema = z.object({
  score: z.number({ message: 'score wajib berupa angka' }).min(0, 'score minimal 0').max(1000, 'score maksimal 1000'),
  feedback: z.string().max(20_000, 'feedback maksimal 20.000 karakter').nullish(),
});

export const reportInputSchema = z.object({
  mentorNotes: z.string().max(10_000, 'mentorNotes maksimal 10.000 karakter').nullish(),
  skillOverrides: z
    .record(z.string().max(30), z.number({ message: 'Skor skill harus berupa angka' }).min(0, 'Skor skill minimal 0').max(100, 'Skor skill maksimal 100'))
    .optional(),
});

export const sendMessageSchema = z.object({
  subject: z.string().trim().max(150, 'subject maksimal 150 karakter').optional(),
  message: z.string({ message: 'message wajib diisi' }).trim().min(1, 'message wajib diisi').max(5000, 'message maksimal 5000 karakter'),
});

export const attentionQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
