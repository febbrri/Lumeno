import { AppError } from '@/domain/errors';
import { QUOTA_FEATURE_CODES } from '@/domain/quotas';
import { GRADING_PRESET_LABELS, isGradingPreset, referencedLessonIds } from '@/domain/grading';
import { lookupSyllabus } from '@/application/services/CourseContentAccess';
import type { EntitlementService } from '@/application/services/EntitlementService';
import type { Actor } from '@/application/services/LearningAccess';
import type { ContentGateway } from '@/domain/contentAuthoring';
import type { CourseSyllabus } from '@/domain/courseContent';
import type { CourseStatus, CurriculumCourse, CurriculumStore } from '@/domain/curriculum';
import type { LearningType } from '@/domain/courses';

export interface CourseView {
  id: string;
  name: string;
  status: CourseStatus;
  learningType: LearningType;
  gradingStyle: string | null;
  gradingStyleLabel: string | null;
  totalLessons: number | null;
  thumbnailUrl: string | null;
  strapiCourseId: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export function toCourseView(course: CurriculumCourse): CourseView {
  return {
    id: course.id,
    name: course.name,
    status: course.status,
    learningType: course.learningType,
    gradingStyle: course.gradingStyle,
    gradingStyleLabel: isGradingPreset(course.gradingStyle) ? GRADING_PRESET_LABELS[course.gradingStyle] : null,
    totalLessons: course.totalLessons,
    thumbnailUrl: course.thumbnailUrl,
    strapiCourseId: course.strapiCourseId,
    createdAt: course.createdAt,
    updatedAt: course.updatedAt,
  };
}

export async function findCourseInTenant(store: CurriculumStore, tenantId: string, courseId: string): Promise<CurriculumCourse> {
  const course = await store.findById(courseId);
  if (!course || course.tenantId !== tenantId) {
    throw new AppError('Course tidak ditemukan di tenant ini', 404);
  }
  return course;
}

export interface ListCoursesInput {
  tenantId: string;
  search?: string | undefined;
  status?: CourseStatus | undefined;
  learningType?: LearningType | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export interface CreateCourseInput {
  tenantId: string;
  name: string;
  description?: string | null | undefined;
  learningType?: LearningType | undefined;
  thumbnailUrl?: string | null | undefined;
}

export interface UpdateCourseInfoInput {
  name?: string | undefined;
  description?: string | null | undefined;
  learningType?: LearningType | undefined;
  thumbnailUrl?: string | null | undefined;
}

export class CurriculumCourseUseCase {
  constructor(
    private store: CurriculumStore,
    private content: ContentGateway,
    private entitlements: Pick<EntitlementService, 'assertWithinQuota'>
  ) {}

  async list(input: ListCoursesInput, actor: Actor) {
    const onlyCourseIds = actor.role === 'teacher' ? await this.store.listAssignedCourseIds(input.tenantId, actor.id) : undefined;
    const page = input.page ?? 1;
    const limit = input.limit ?? 20;

    const result = await this.store.listByTenant({
      tenantId: input.tenantId,
      search: input.search,
      status: input.status,
      learningType: input.learningType,
      onlyCourseIds,
      page,
      limit,
    });

    return {
      items: result.items.map((item) => ({ ...toCourseView(item), activeEnrollments: item.activeEnrollments, classCount: item.classCount })),
      pagination: { page, limit, totalItems: result.totalItems, totalPages: Math.max(1, Math.ceil(result.totalItems / limit)) },
    };
  }

  async create(input: CreateCourseInput) {
    const currentCount = await this.store.countByTenant(input.tenantId);
    await this.entitlements.assertWithinQuota(input.tenantId, QUOTA_FEATURE_CODES.MAX_COURSES, currentCount + 1, 'course (MAX_COURSES)');

    const created = await this.content.createCourse({
      tenantId: input.tenantId,
      name: input.name,
      description: input.description ?? null,
    });

    try {
      const course = await this.store.create({
        tenantId: input.tenantId,
        strapiCourseId: created.id,
        name: input.name,
        learningType: input.learningType ?? 'sequential',
        thumbnailUrl: input.thumbnailUrl ?? null,
      });
      return toCourseView(course);
    } catch (error) {
      await this.content.deleteCourse(created.id).catch(() => undefined);
      throw error;
    }
  }

  async get(tenantId: string, courseId: string, actor: Actor) {
    const course = await findCourseInTenant(this.store, tenantId, courseId);
    await this.assertTeacherAssigned(tenantId, courseId, actor);

    const lookup = await lookupSyllabus(this.content, tenantId, course.strapiCourseId);
    const syllabus = lookup.course?.syllabus ?? null;

    if (syllabus && course.totalLessons !== syllabus.totalLessons) {
      await this.store.setTotalLessons(course.id, syllabus.totalLessons);
      course.totalLessons = syllabus.totalLessons;
    }

    return {
      course: toCourseView(course),
      description: lookup.course?.description ?? null,
      syllabusStatus: lookup.status,
      syllabus,
      publishBlockers: this.publishBlockers(course, syllabus),
    };
  }

  async updateInfo(tenantId: string, courseId: string, patch: UpdateCourseInfoInput) {
    const course = await findCourseInTenant(this.store, tenantId, courseId);

    if (patch.name !== undefined || patch.description !== undefined) {
      await this.content.updateCourse(course.strapiCourseId, { name: patch.name, description: patch.description });
    }

    const updated = await this.store.update(course.id, {
      name: patch.name,
      learningType: patch.learningType,
      thumbnailUrl: patch.thumbnailUrl,
    });
    return toCourseView(updated);
  }

  async setStatus(tenantId: string, courseId: string, status: CourseStatus) {
    const course = await findCourseInTenant(this.store, tenantId, courseId);
    if (course.status === status) return toCourseView(course);

    if (status === 'published') {
      const lookup = await lookupSyllabus(this.content, tenantId, course.strapiCourseId);
      if (lookup.status === 'unavailable') {
        throw new AppError('Tidak bisa memeriksa isi course karena layanan konten sedang tidak tersedia', 503);
      }
      const blockers = this.publishBlockers(course, lookup.course?.syllabus ?? null);
      if (blockers.length > 0) {
        throw new AppError(`Course belum bisa dipublikasikan: ${blockers.join('; ')}`, 409);
      }
    }

    return toCourseView(await this.store.setStatus(course.id, status));
  }

  /** Usage & Overrides Monitor (read-only). */
  async usage(tenantId: string, courseId: string) {
    const course = await findCourseInTenant(this.store, tenantId, courseId);
    const usage = await this.store.getUsage(tenantId, courseId);

    return {
      course: toCourseView(course),
      classes: usage.classes.map((entry) => ({
        classId: entry.classId,
        className: entry.className,
        status: entry.status,
        mentorNames: entry.mentorNames,
        activeStudents: entry.activeStudents,
        gradingStyle: entry.gradingStyle ?? course.gradingStyle,
        hasGradingOverride: entry.gradingStyle !== null && entry.gradingStyle !== course.gradingStyle,
      })),
      individualEnrollments: usage.individualEnrollments,
      totals: {
        classes: usage.classes.length,
        overrides: usage.classes.filter((entry) => entry.gradingStyle !== null && entry.gradingStyle !== course.gradingStyle).length,
        activeStudents: usage.classes.reduce((sum, entry) => sum + entry.activeStudents, 0) + usage.individualEnrollments,
      },
    };
  }

  private async assertTeacherAssigned(tenantId: string, courseId: string, actor: Actor): Promise<void> {
    if (actor.role !== 'teacher') return;
    const assigned = await this.store.listAssignedCourseIds(tenantId, actor.id);
    if (!assigned.includes(courseId)) {
      throw new AppError('Course ini bukan course yang Anda ampu', 403);
    }
  }

  private publishBlockers(course: CurriculumCourse, syllabus: CourseSyllabus | null): string[] {
    const blockers: string[] = [];
    if (!syllabus) {
      blockers.push('isi course tidak bisa dibaca dari layanan konten');
      return blockers;
    }
    if (syllabus.totalLessons === 0) blockers.push('course belum punya lesson');

    if (isGradingPreset(course.gradingStyle)) {
      const known = new Set(syllabus.modules.flatMap((module) => module.lessons.map((lesson) => lesson.id)));
      const missing = referencedLessonIds(course.gradingStyle, course.gradingRules).filter((id) => !known.has(id));
      if (missing.length > 0) blockers.push('aturan penilaian merujuk lesson yang sudah tidak ada');
    }
    return blockers;
  }
}
