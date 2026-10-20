import { z } from 'zod';
import { COURSE_STATUS_VALUES } from '@/domain/curriculum';
import { LEARNING_TYPE_VALUES } from '@/domain/courses';
import { SYLLABUS_LESSON_TYPES } from '@/domain/courseContent';
import { MAX_QUIZ_OPTIONS, MAX_QUIZ_QUESTIONS, SUBMISSION_TYPES } from '@/domain/contentAuthoring';

const httpUrl = (label: string) =>
  z
    .string({ message: `${label} harus berupa teks` })
    .trim()
    .max(500, `${label} maksimal 500 karakter`)
    .refine((value) => /^https?:\/\//i.test(value), `${label} harus diawali http:// atau https://`);

const titleSchema = (label: string) =>
  z.string({ message: `${label} wajib diisi` }).trim().min(1, `${label} wajib diisi`).max(255, `${label} maksimal 255 karakter`);

const learningTypeSchema = z.enum(LEARNING_TYPE_VALUES, { message: `learningType harus salah satu dari: ${LEARNING_TYPE_VALUES.join(', ')}` });
const statusSchema = z.enum(COURSE_STATUS_VALUES, { message: `status harus salah satu dari: ${COURSE_STATUS_VALUES.join(', ')}` });

export const contentIdParam = z
  .string()
  .regex(/^[A-Za-z0-9_-]{1,100}$/, 'ID konten tidak valid');

export const listCurriculumCoursesQuerySchema = z.object({
  search: z.string().trim().min(1).max(100).optional(),
  status: statusSchema.optional(),
  learningType: learningTypeSchema.optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const createCurriculumCourseSchema = z.object({
  name: z.string({ message: 'name wajib diisi' }).trim().min(2, 'name minimal 2 karakter').max(255, 'name maksimal 255 karakter'),
  description: z.string().trim().max(5000, 'description maksimal 5000 karakter').nullish(),
  learningType: learningTypeSchema.optional(),
  thumbnailUrl: httpUrl('thumbnailUrl').nullish(),
});

export const updateCurriculumCourseSchema = z
  .object({
    name: z.string().trim().min(2, 'name minimal 2 karakter').max(255, 'name maksimal 255 karakter').optional(),
    description: z.string().trim().max(5000, 'description maksimal 5000 karakter').nullable().optional(),
    learningType: learningTypeSchema.optional(),
    thumbnailUrl: httpUrl('thumbnailUrl').nullable().optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi: name, description, learningType, atau thumbnailUrl',
  });

export const updateCourseStatusSchema = z.object({ status: statusSchema });

export const moduleTitleSchema = z.object({ title: titleSchema('title') });

const quizSchema = z.object({
  passingScore: z.number({ message: 'passingScore harus berupa angka' }).min(0, 'passingScore minimal 0').max(100, 'passingScore maksimal 100').optional(),
  questions: z
    .array(
      z.object({
        id: z.string().max(40).optional(),
        text: z.string({ message: 'text soal wajib diisi' }).trim().min(1, 'text soal wajib diisi').max(2000, 'text soal maksimal 2000 karakter'),
        explanation: z.string().max(2000, 'explanation maksimal 2000 karakter').nullish(),
        options: z
          .array(
            z.object({
              id: z.string().max(40).optional(),
              text: z.string({ message: 'text pilihan wajib diisi' }).trim().min(1, 'text pilihan wajib diisi').max(500, 'text pilihan maksimal 500 karakter'),
              correct: z.boolean({ message: 'correct harus berupa true/false' }),
            })
          )
          .min(2, 'Setiap soal minimal punya 2 pilihan')
          .max(MAX_QUIZ_OPTIONS, `Setiap soal maksimal ${MAX_QUIZ_OPTIONS} pilihan`),
      })
    )
    .max(MAX_QUIZ_QUESTIONS, `Kuis maksimal ${MAX_QUIZ_QUESTIONS} soal`),
});

const assignmentSchema = z.object({
  maxScore: z.number().positive('maxScore harus lebih dari 0').max(1000, 'maxScore maksimal 1000').optional(),
  submissionTypes: z.array(z.enum(SUBMISSION_TYPES)).min(1, 'Pilih minimal satu jenis pengumpulan').optional(),
});

const lessonFields = {
  lessonType: z.enum(SYLLABUS_LESSON_TYPES, { message: `lessonType harus salah satu dari: ${SYLLABUS_LESSON_TYPES.join(', ')}` }),
  content: z.string().max(200_000, 'content terlalu panjang').nullable(),
  videoUrl: httpUrl('videoUrl').nullable(),
  fileKey: z.string().max(100).nullable(),
  fileName: z.string().trim().max(255).nullable(),
  quiz: quizSchema.nullable(),
  assignment: assignmentSchema.nullable(),
};

export const createLessonSchema = z.object({
  title: titleSchema('title'),
  lessonType: lessonFields.lessonType.optional(),
  content: lessonFields.content.optional(),
  videoUrl: lessonFields.videoUrl.optional(),
  fileKey: lessonFields.fileKey.optional(),
  fileName: lessonFields.fileName.optional(),
  quiz: lessonFields.quiz.optional(),
  assignment: lessonFields.assignment.optional(),
});

export const updateLessonSchema = z
  .object({
    title: titleSchema('title').optional(),
    lessonType: lessonFields.lessonType.optional(),
    content: lessonFields.content.optional(),
    videoUrl: lessonFields.videoUrl.optional(),
    fileKey: lessonFields.fileKey.optional(),
    fileName: lessonFields.fileName.optional(),
    quiz: lessonFields.quiz.optional(),
    assignment: lessonFields.assignment.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field lesson harus diisi',
  });

export const reorderSyllabusSchema = z.object({
  modules: z
    .array(
      z.object({
        moduleId: contentIdParam,
        lessonIds: z.array(contentIdParam).max(500, 'Maksimal 500 lesson per bab'),
      })
    )
    .max(200, 'Maksimal 200 bab'),
});

const weightItem = z.object({
  lessonId: contentIdParam,
  weight: z.number({ message: 'weight harus berupa angka' }).gt(0, 'weight harus lebih dari 0').max(100, 'weight maksimal 100'),
});

export const gradingRulesSchema = z.discriminatedUnion('preset', [
  z.object({ preset: z.literal('milestone'), rules: z.object({ items: z.array(weightItem).max(200) }) }),
  z.object({ preset: z.literal('portfolio'), rules: z.object({ items: z.array(weightItem).max(200) }) }),
  z.object({
    preset: z.literal('pre_post'),
    rules: z.object({ preLessonId: contentIdParam, postLessonId: contentIdParam }),
  }),
  z.object({
    preset: z.literal('competency'),
    rules: z.object({
      skills: z.array(z.object({ code: z.string().trim().min(1).max(30), name: z.string().trim().min(1, 'Nama skill wajib diisi').max(100) })).max(30, 'Maksimal 30 skill'),
      lessonSkills: z.array(z.object({ lessonId: contentIdParam, skillCodes: z.array(z.string().max(30)).max(30) })).max(200),
    }),
  }),
]);
