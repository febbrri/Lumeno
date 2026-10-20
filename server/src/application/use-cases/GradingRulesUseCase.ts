import { AppError } from '@/domain/errors';
import { lookupSyllabus } from '@/application/services/CourseContentAccess';
import { findCourseInTenant } from '@/application/use-cases/CurriculumCourseUseCase';
import { flattenSyllabus, isAssessmentType } from '@/domain/learning';
import { GRADING_PRESET_LABELS, GRADING_PRESETS, sumWeights, weightsAreComplete } from '@/domain/grading';
import type { CompetencyRules, GradingPreset, GradingRules, PrePostRules, WeightedRules } from '@/domain/grading';
import type { CourseContentProvider } from '@/domain/courseContent';
import type { CurriculumStore } from '@/domain/curriculum';

export type GradingRulesInput =
  | { preset: 'milestone' | 'portfolio'; rules: WeightedRules }
  | { preset: 'pre_post'; rules: PrePostRules }
  | { preset: 'competency'; rules: CompetencyRules };

const SKILL_CODE = /^[a-z0-9_-]{1,30}$/;

export class GradingRulesUseCase {
  constructor(
    private store: CurriculumStore,
    private content: CourseContentProvider
  ) {}

  async get(tenantId: string, courseId: string) {
    const course = await findCourseInTenant(this.store, tenantId, courseId);
    const lookup = await lookupSyllabus(this.content, tenantId, course.strapiCourseId);
    const lessons = lookup.course ? flattenSyllabus(lookup.course.syllabus) : [];

    return {
      courseId: course.id,
      activePreset: course.gradingStyle,
      presets: GRADING_PRESETS.map((preset) => ({ preset, label: GRADING_PRESET_LABELS[preset] })),
      rules: course.gradingRules,
      weightTotals: {
        milestone: sumWeights(course.gradingRules.milestone?.items ?? []),
        portfolio: sumWeights(course.gradingRules.portfolio?.items ?? []),
      },
      syllabusStatus: lookup.status,
      assessableLessons: lessons
        .filter((lesson) => isAssessmentType(lesson.lessonType))
        .map((lesson) => ({ id: lesson.id, title: lesson.title, lessonType: lesson.lessonType, moduleTitle: lesson.moduleTitle })),
    };
  }

  async set(tenantId: string, courseId: string, input: GradingRulesInput) {
    const course = await findCourseInTenant(this.store, tenantId, courseId);
    const lookup = await lookupSyllabus(this.content, tenantId, course.strapiCourseId);
    if (lookup.status === 'unavailable') {
      throw new AppError('Tidak bisa memvalidasi lesson karena layanan konten sedang tidak tersedia', 503);
    }
    if (!lookup.course) {
      throw new AppError('Konten course tidak ditemukan di layanan konten', 404);
    }

    const assessable = new Map(
      flattenSyllabus(lookup.course.syllabus)
        .filter((lesson) => isAssessmentType(lesson.lessonType))
        .map((lesson) => [lesson.id, lesson] as const)
    );
    const requireAssessable = (lessonId: string) => {
      if (!assessable.has(lessonId)) {
        throw new AppError(`Lesson "${lessonId}" bukan kuis/tugas di course ini, jadi tidak bisa dinilai`, 400);
      }
    };

    const merged: GradingRules = { ...course.gradingRules };

    switch (input.preset) {
      case 'milestone':
      case 'portfolio': {
        const ids = input.rules.items.map((item) => item.lessonId);
        if (ids.length === 0) throw new AppError('Minimal satu kuis/tugas harus diberi bobot', 400);
        if (new Set(ids).size !== ids.length) throw new AppError('Ada kuis/tugas yang diberi bobot lebih dari sekali', 400);
        ids.forEach(requireAssessable);
        if (!weightsAreComplete(input.rules.items)) {
          throw new AppError(`Total bobot harus tepat 100% (saat ini ${sumWeights(input.rules.items)}%)`, 400);
        }
        merged[input.preset] = { items: input.rules.items.map((item) => ({ lessonId: item.lessonId, weight: item.weight })) };
        break;
      }
      case 'pre_post': {
        const { preLessonId, postLessonId } = input.rules;
        if (preLessonId === postLessonId) throw new AppError('Pre-test dan Post-test harus lesson yang berbeda', 400);
        requireAssessable(preLessonId);
        requireAssessable(postLessonId);
        merged.pre_post = { preLessonId, postLessonId };
        break;
      }
      case 'competency': {
        const codes = input.rules.skills.map((skill) => skill.code);
        if (codes.length === 0) throw new AppError('Minimal satu skill harus didefinisikan', 400);
        if (new Set(codes).size !== codes.length) throw new AppError('Kode skill tidak boleh kembar', 400);
        if (codes.some((code) => !SKILL_CODE.test(code))) {
          throw new AppError('Kode skill hanya boleh huruf kecil, angka, underscore, dan strip (maks 30 karakter)', 400);
        }
        const known = new Set(codes);
        for (const entry of input.rules.lessonSkills) {
          requireAssessable(entry.lessonId);
          const unknown = entry.skillCodes.find((code) => !known.has(code));
          if (unknown) throw new AppError(`Skill "${unknown}" belum didefinisikan`, 400);
        }
        const taggedLessons = input.rules.lessonSkills.map((entry) => entry.lessonId);
        if (new Set(taggedLessons).size !== taggedLessons.length) {
          throw new AppError('Satu lesson hanya boleh muncul sekali di pemetaan skill', 400);
        }
        merged.competency = {
          skills: input.rules.skills.map((skill) => ({ code: skill.code, name: skill.name.trim() })),
          lessonSkills: input.rules.lessonSkills.map((entry) => ({ lessonId: entry.lessonId, skillCodes: [...new Set(entry.skillCodes)] })),
        };
        break;
      }
    }

    const updated = await this.store.setGradingRules(course.id, input.preset as GradingPreset, merged);
    return { courseId: updated.id, activePreset: updated.gradingStyle, rules: updated.gradingRules };
  }
}
