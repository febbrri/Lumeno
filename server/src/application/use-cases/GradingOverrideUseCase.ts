import { AppError } from '@/domain/errors';
import { findClassInTenant } from '@/application/use-cases/ClassAccess';
import { GRADING_PRESET_LABELS } from '@/domain/grading';
import type { GradingPreset, GradingRules } from '@/domain/grading';
import type { CurriculumStore } from '@/domain/curriculum';
import type { ClassFinder } from '@/application/use-cases/ClassAccess';

export interface GradingOverrideStore {
  setClassStyle(classId: string, style: GradingPreset | null): Promise<void>;
  setEnrollmentStyle(enrollmentId: string, style: GradingPreset | null): Promise<void>;
}

export interface EnrollmentFinder {
  findById(id: string): Promise<{ id: string; tenantId: string; courseId: string | null } | null>;
}

function isConfigured(preset: GradingPreset, rules: GradingRules): boolean {
  switch (preset) {
    case 'milestone':
    case 'portfolio':
      return (rules[preset]?.items.length ?? 0) > 0;
    case 'pre_post':
      return rules.pre_post !== undefined;
    case 'competency':
      return (rules.competency?.skills.length ?? 0) > 0;
  }
}

export class GradingOverrideUseCase {
  constructor(
    private classes: ClassFinder,
    private enrollments: EnrollmentFinder,
    private curriculum: CurriculumStore,
    private store: GradingOverrideStore
  ) {}

  async setForClass(tenantId: string, classId: string, style: GradingPreset | null) {
    const found = await findClassInTenant(this.classes, tenantId, classId);
    await this.assertConfigured(found.courseId, style);
    await this.store.setClassStyle(classId, style);
    return { classId, gradingStyle: style };
  }

  async setForEnrollment(tenantId: string, enrollmentId: string, style: GradingPreset | null) {
    const found = await this.enrollments.findById(enrollmentId);
    if (!found || found.tenantId !== tenantId) throw new AppError('Enrollment tidak ditemukan di tenant ini', 404);
    if (!found.courseId) throw new AppError('Enrollment ini belum terhubung ke course', 409);
    await this.assertConfigured(found.courseId, style);
    await this.store.setEnrollmentStyle(enrollmentId, style);
    return { enrollmentId, gradingStyle: style };
  }

  private async assertConfigured(courseId: string, style: GradingPreset | null): Promise<void> {
    if (style === null) return;
    const course = await this.curriculum.findById(courseId);
    if (!course) throw new AppError('Course tidak ditemukan', 404);
    if (!isConfigured(style, course.gradingRules)) {
      throw new AppError(
        `Course belum punya aturan untuk gaya "${GRADING_PRESET_LABELS[style]}". Atur dulu di Course Builder > Grading Rules`,
        409
      );
    }
  }
}
