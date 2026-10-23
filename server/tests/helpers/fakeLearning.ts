import { AppError } from '@/domain/errors';
import { isMentorOf } from '@/application/services/LearningAccess';
import type {
  ContentGateway,
  ContentLesson,
  LessonWrite,
} from '@/domain/contentAuthoring';
import type { ContentCatalogPage, ContentCourse, ContentCourseWithSyllabus, SyllabusModule } from '@/domain/courseContent';
import type { CurriculumCourse, CurriculumStore, CourseStatus, CourseUsageData, ListCurriculumCoursesParams, CurriculumCourseListItem } from '@/domain/curriculum';
import type { GradingPreset, GradingRules } from '@/domain/grading';
import type {
  EnrollmentContext,
  GradeInput,
  LearningContextStore,
  MarkCompletedInput,
  MilestoneDue,
  NewSubmission,
  ProgressRecord,
  ProgressStore,
  PublishedReportListItem,
  QueueFilter,
  QueueItem,
  ReportRecord,
  ReportStore,
  SaveReportDraftInput,
  ScopeClassRow,
  ScopeEnrollmentFilter,
  ScopeEnrollmentRow,
  SubmissionContentPatch,
  SubmissionRecord,
  SubmissionStore,
  TeacherScope,
} from '@/domain/learningPorts';
import type { FileStoragePort, StorageArea } from '@/domain/fileStorage';

export const TENANT = 'tenant-1';

export function makeContext(overrides: Partial<EnrollmentContext> = {}): EnrollmentContext {
  return {
    id: 'enr-1', tenantId: TENANT, status: 'active',
    studentId: 'stu-1', studentName: 'Andi', studentEmail: 'andi@test.id',
    courseId: 'course-1', courseName: 'Matematika', strapiCourseId: 'strapi-1', courseStatus: 'published',
    learningType: 'sequential', courseGradingStyle: 'milestone', courseGradingRules: {},
    enrollmentGradingStyle: null, classId: 'class-1', className: 'Kelas A', classGradingStyle: null,
    mentorId: null, mentorName: null, classMentorIds: ['tch-1'],
    ...overrides,
  };
}

export class FakeContentGateway implements ContentGateway {
  courses = new Map<string, ContentCourseWithSyllabus>();
  lessons = new Map<string, ContentLesson>();
  unavailable = false;
  calls: string[] = [];
  private seq = 0;

  seed(strapiId = 'strapi-1', tenantId: string | null = TENANT) {
    const modules: SyllabusModule[] = [
      { id: 'm1', title: 'Bab 1', order: 0, lessons: [
        { id: 'l-text', title: 'Pengantar', order: 0, lessonType: 'text' },
        { id: 'l-quiz', title: 'Kuis', order: 1, lessonType: 'quiz' },
        { id: 'l-task', title: 'Tugas', order: 2, lessonType: 'assignment' },
      ] },
      { id: 'm2', title: 'Bab 2', order: 1, lessons: [{ id: 'l-last', title: 'Penutup', order: 0, lessonType: 'text' }] },
    ];
    this.courses.set(strapiId, { id: strapiId, name: 'Matematika', description: 'Deskripsi', tenantId, syllabus: { modules, totalLessons: 4 } });
    const base = { videoUrl: null, fileUrl: null, fileName: null, quiz: null, assignment: null, content: null };
    this.lessons.set('l-text', { ...base, id: 'l-text', title: 'Pengantar', order: 0, lessonType: 'text', content: '<p>Isi</p>' });
    this.lessons.set('l-quiz', {
      ...base, id: 'l-quiz', title: 'Kuis', order: 1, lessonType: 'quiz',
      quiz: { passingScore: 70, questions: [
        { id: 'q1', text: '1+1', explanation: '2', options: [{ id: 'a', text: '1', correct: false }, { id: 'b', text: '2', correct: true }] },
        { id: 'q2', text: 'Prima', explanation: null, options: [{ id: 'a', text: '2', correct: true }, { id: 'b', text: '3', correct: true }, { id: 'c', text: '4', correct: false }] },
      ] },
    });
    this.lessons.set('l-task', { ...base, id: 'l-task', title: 'Tugas', order: 2, lessonType: 'assignment', assignment: { maxScore: 50, submissionTypes: ['text', 'url', 'file'] } });
    this.lessons.set('l-last', { ...base, id: 'l-last', title: 'Penutup', order: 0, lessonType: 'text' });
    return this;
  }

  private guard() { if (this.unavailable) throw new AppError('Layanan konten (Strapi) tidak dapat dihubungi', 503); }
  async getCourse(id: string): Promise<ContentCourse | null> { this.guard(); const c = this.courses.get(id); return c ? { id: c.id, name: c.name, description: c.description, tenantId: c.tenantId } : null; }
  async getCourseWithSyllabus(id: string) { this.guard(); return this.courses.get(id) ?? null; }
  async listCourses(): Promise<ContentCatalogPage> { this.guard(); return { items: [], total: 0 }; }
  async getLesson(id: string) { this.guard(); return this.lessons.get(id) ?? null; }

  async createCourse(input: { tenantId: string; name: string; description: string | null }): Promise<ContentCourse> {
    this.guard(); this.calls.push('createCourse');
    const id = `strapi-new-${++this.seq}`;
    this.courses.set(id, { id, name: input.name, description: input.description, tenantId: input.tenantId, syllabus: { modules: [], totalLessons: 0 } });
    return { id, name: input.name, description: input.description, tenantId: input.tenantId };
  }
  async updateCourse(id: string, patch: { name?: string | undefined; description?: string | null | undefined }) {
    this.guard(); this.calls.push(`updateCourse:${id}`);
    const c = this.courses.get(id); if (c) { if (patch.name !== undefined) c.name = patch.name; if (patch.description !== undefined) c.description = patch.description; }
  }
  async deleteCourse(id: string) { this.calls.push(`deleteCourse:${id}`); this.courses.delete(id); }

  private find(courseLessonId: string) {
    for (const course of this.courses.values()) for (const m of course.syllabus.modules) {
      const lesson = m.lessons.find((l) => l.id === courseLessonId); if (lesson) return { course, module: m, lesson };
    }
    return null;
  }
  private recount(course: ContentCourseWithSyllabus) { course.syllabus.totalLessons = course.syllabus.modules.reduce((n, m) => n + m.lessons.length, 0); }

  async createModule(courseId: string, input: { title: string; order: number }) {
    this.guard(); const c = this.courses.get(courseId)!; const id = `m-new-${++this.seq}`;
    c.syllabus.modules.push({ id, title: input.title, order: input.order, lessons: [] }); this.calls.push(`createModule:${id}`); return { id };
  }
  async updateModule(id: string, patch: { title?: string | undefined; order?: number | undefined }) {
    this.calls.push(`updateModule:${id}:${JSON.stringify(patch)}`);
    for (const c of this.courses.values()) { const m = c.syllabus.modules.find((x) => x.id === id); if (m) { if (patch.title !== undefined) m.title = patch.title; if (patch.order !== undefined) m.order = patch.order; c.syllabus.modules.sort((a, b) => a.order - b.order); } }
  }
  async deleteModule(id: string) {
    this.calls.push(`deleteModule:${id}`);
    for (const c of this.courses.values()) { c.syllabus.modules = c.syllabus.modules.filter((m) => m.id !== id); this.recount(c); }
  }
  async createLesson(moduleId: string, input: LessonWrite & { title: string; order: number }) {
    this.guard(); const id = `l-new-${++this.seq}`;
    for (const c of this.courses.values()) { const m = c.syllabus.modules.find((x) => x.id === moduleId); if (m) { m.lessons.push({ id, title: input.title, order: input.order, lessonType: input.lessonType ?? null }); this.recount(c); } }
    this.lessons.set(id, { id, title: input.title, order: input.order, lessonType: input.lessonType ?? null, content: input.content ?? null, videoUrl: input.videoUrl ?? null, fileUrl: input.fileUrl ?? null, fileName: input.fileName ?? null, quiz: input.quiz ?? null, assignment: input.assignment ?? null });
    this.calls.push(`createLesson:${id}`); return { id };
  }
  async updateLesson(id: string, patch: LessonWrite & { order?: number | undefined; moduleId?: string | undefined }) {
    this.calls.push(`updateLesson:${id}:${JSON.stringify({ order: patch.order, moduleId: patch.moduleId })}`);
    const found = this.find(id); if (!found) return;
    if (patch.title !== undefined) found.lesson.title = patch.title;
    if (patch.lessonType !== undefined) found.lesson.lessonType = patch.lessonType;
    if (patch.order !== undefined) found.lesson.order = patch.order;
    if (patch.moduleId && patch.moduleId !== found.module.id) {
      found.module.lessons = found.module.lessons.filter((l) => l.id !== id);
      found.course.syllabus.modules.find((m) => m.id === patch.moduleId)?.lessons.push(found.lesson);
    }
    for (const m of found.course.syllabus.modules) m.lessons.sort((a, b) => a.order - b.order);
    const detail = this.lessons.get(id); if (detail) Object.assign(detail, Object.fromEntries(Object.entries(patch).filter(([k, v]) => v !== undefined && k !== 'moduleId')));
  }
  async deleteLesson(id: string) {
    this.calls.push(`deleteLesson:${id}`);
    for (const c of this.courses.values()) { for (const m of c.syllabus.modules) m.lessons = m.lessons.filter((l) => l.id !== id); this.recount(c); }
    this.lessons.delete(id);
  }
}

export class FakeProgressStore implements ProgressStore {
  rows: ProgressRecord[] = [];
  async listByEnrollment(id: string) { return this.rows.filter((r) => r.enrollmentId === id); }
  async listByEnrollments(ids: readonly string[]) { return this.rows.filter((r) => ids.includes(r.enrollmentId)); }
  async markCompleted(input: MarkCompletedInput) {
    const existing = this.rows.find((r) => r.enrollmentId === input.enrollmentId && r.lessonId === input.lessonId);
    if (existing) { existing.status = 'completed'; existing.score = input.score ?? existing.score; existing.feedback = input.feedback ?? existing.feedback; existing.completedAt ??= new Date(); existing.updatedAt = new Date(); return; }
    this.rows.push({ enrollmentId: input.enrollmentId, lessonId: input.lessonId, status: 'completed', score: input.score ?? null, feedback: input.feedback ?? null, completedAt: new Date(), updatedAt: new Date() });
  }
  async markInProgress(enrollmentId: string, lessonId: string) {
    if (!this.rows.some((r) => r.enrollmentId === enrollmentId && r.lessonId === lessonId)) {
      this.rows.push({ enrollmentId, lessonId, status: 'in_progress', score: null, feedback: null, completedAt: null, updatedAt: new Date() });
    }
  }
}

export class FakeContextStore implements LearningContextStore {
  enrollments = new Map<string, EnrollmentContext>();
  scopeRows: ScopeEnrollmentRow[] = [];
  scopeClasses: ScopeClassRow[] = [];
  milestones: MilestoneDue[] = [];
  add(context: EnrollmentContext) { this.enrollments.set(context.id, context); return context; }
  async findEnrollment(tenantId: string, id: string) { const e = this.enrollments.get(id); return e && e.tenantId === tenantId ? e : null; }
  async listStudentEnrollments(tenantId: string, studentId: string) { return [...this.enrollments.values()].filter((e) => e.tenantId === tenantId && e.studentId === studentId && e.status !== 'dropped'); }
  async listScopeEnrollments(_t: string, _scope: TeacherScope, filter: ScopeEnrollmentFilter) {
    return this.scopeRows.filter((r) => (!filter.status || r.status === filter.status) && (!filter.classId || r.classId === filter.classId) && (!filter.individualOnly || r.classId === null));
  }
  async listScopeClasses() { return this.scopeClasses; }
  async listUpcomingMilestones(_t: string, classIds: readonly string[], from: Date, limit: number) {
    return this.milestones.filter((m) => classIds.includes(m.classId) && m.dueDate >= from).sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime()).slice(0, limit);
  }
}

export class FakeSubmissionStore implements SubmissionStore {
  rows: SubmissionRecord[] = [];
  private seq = 0;
  constructor(private context: FakeContextStore) {}

  async create(input: NewSubmission) {
    const row: SubmissionRecord = {
      id: `sub-${++this.seq}`, tenantId: input.tenantId, enrollmentId: input.enrollmentId, lessonId: input.lessonId, kind: input.kind, attempt: input.attempt, status: input.status,
      answers: input.answers ?? null, textContent: input.textContent ?? null, url: input.url ?? null, fileKey: input.fileKey ?? null, fileName: input.fileName ?? null, fileSize: input.fileSize ?? null,
      score: input.score ?? null, maxScore: input.maxScore ?? null, passed: input.passed ?? null, feedback: null, gradedBy: null, submittedAt: new Date(), gradedAt: input.status === 'graded' ? new Date() : null,
    };
    this.rows.push(row); return row;
  }
  async replaceContent(id: string, patch: SubmissionContentPatch) { const row = this.rows.find((r) => r.id === id)!; Object.assign(row, patch, { submittedAt: new Date() }); return row; }
  async applyGrade(id: string, input: GradeInput) { const row = this.rows.find((r) => r.id === id)!; Object.assign(row, { status: 'graded', score: input.score, maxScore: input.maxScore, feedback: input.feedback, gradedBy: input.gradedBy, gradedAt: new Date() }); return row; }
  async findById(tenantId: string, id: string) { return this.rows.find((r) => r.id === id && r.tenantId === tenantId) ?? null; }
  async findByFileKey(tenantId: string, key: string) { return this.rows.find((r) => r.fileKey === key && r.tenantId === tenantId) ?? null; }
  async listByEnrollment(enrollmentId: string) { return this.rows.filter((r) => r.enrollmentId === enrollmentId).sort((a, b) => b.attempt - a.attempt); }

  private inScope(row: SubmissionRecord, scope: TeacherScope) {
    if (scope.teacherId === null) return true;
    const ctx = this.context.enrollments.get(row.enrollmentId);
    return !!ctx && isMentorOf(ctx, scope.teacherId);
  }
  private pending(scope: TeacherScope, filter: Pick<QueueFilter, 'courseId' | 'classId'> = {}) {
    return this.rows.filter((r) => r.kind === 'assignment' && r.status === 'submitted' && this.inScope(r, scope) && (!filter.classId || this.context.enrollments.get(r.enrollmentId)?.classId === filter.classId));
  }
  async listQueue(_tenantId: string, scope: TeacherScope, filter: QueueFilter) {
    const rows = this.rows.filter((r) => r.kind === 'assignment' && (!filter.status || r.status === filter.status) && this.inScope(r, scope));
    const items: QueueItem[] = rows.map((r) => {
      const c = this.context.enrollments.get(r.enrollmentId)!;
      return { id: r.id, enrollmentId: r.enrollmentId, studentId: c.studentId, studentName: c.studentName, courseId: c.courseId, courseName: c.courseName, strapiCourseId: c.strapiCourseId, classId: c.classId, className: c.className, lessonId: r.lessonId, attempt: r.attempt, status: r.status, submittedAt: r.submittedAt, gradedAt: r.gradedAt, score: r.score, maxScore: r.maxScore };
    });
    return { items: items.slice((filter.page - 1) * filter.limit, filter.page * filter.limit), total: items.length };
  }
  async findNextPending(_t: string, scope: TeacherScope, filter: Pick<QueueFilter, 'courseId' | 'classId'>, excludeId: string) { return this.pending(scope, filter).find((r) => r.id !== excludeId)?.id ?? null; }
  async countPending(_t: string, scope: TeacherScope) { return this.pending(scope).length; }
  async listRecentFeedback(_t: string, studentId: string, limit: number) {
    return this.rows.filter((r) => r.status === 'graded' && r.feedback && this.context.enrollments.get(r.enrollmentId)?.studentId === studentId).slice(0, limit);
  }
}

export class FakeReportStore implements ReportStore {
  rows = new Map<string, ReportRecord>();
  private seq = 0;
  async findByEnrollment(id: string) { return this.rows.get(id) ?? null; }
  async saveDraft(input: SaveReportDraftInput) {
    const existing = this.rows.get(input.enrollmentId);
    const row: ReportRecord = { id: existing?.id ?? `rep-${++this.seq}`, tenantId: input.tenantId, enrollmentId: input.enrollmentId, gradingStyle: input.gradingStyle, status: 'draft', finalScore: input.finalScore, mentorNotes: input.mentorNotes, metadata: input.metadata, issuedBy: input.issuedBy, publishedAt: null, createdAt: new Date(), updatedAt: new Date() };
    this.rows.set(input.enrollmentId, row); return row;
  }
  async publish(id: string, input: { issuedBy: string; finalScore: number | null; metadata: Record<string, unknown> }) {
    const row = [...this.rows.values()].find((r) => r.id === id)!; Object.assign(row, { status: 'published', publishedAt: new Date(), ...input, issuedBy: input.issuedBy, metadata: input.metadata }); return row;
  }
  async listPublishedForStudent(): Promise<PublishedReportListItem[]> { return []; }
}

export class FakeFileStorage implements FileStoragePort {
  files = new Set<string>();
  async exists(tenantId: string, area: StorageArea, key: string) { return this.files.has(`${tenantId}/${area}/${key}`); }
  absolutePath(tenantId: string, area: StorageArea, key: string) { return `/fake/${tenantId}/${area}/${key}`; }
  add(tenantId: string, area: StorageArea, key: string) { this.files.add(`${tenantId}/${area}/${key}`); }
}

export class FakeCurriculumStore implements CurriculumStore {
  courses = new Map<string, CurriculumCourse>();
  assigned: Record<string, string[]> = {};
  usage: CourseUsageData = { classes: [], individualEnrollments: 0 };
  learnerActivity = false;
  failCreate = false;
  private seq = 0;

  add(partial: Partial<CurriculumCourse> = {}): CurriculumCourse {
    const course: CurriculumCourse = { id: `course-${++this.seq}`, tenantId: TENANT, strapiCourseId: 'strapi-1', name: 'Matematika', learningType: 'sequential', gradingStyle: null, createdAt: new Date(), status: 'draft', totalLessons: 4, thumbnailUrl: null, gradingRules: {}, updatedAt: new Date(), ...partial };
    this.courses.set(course.id, course); return course;
  }
  async findById(id: string) { return this.courses.get(id) ?? null; }
  async countByTenant(tenantId: string) { return [...this.courses.values()].filter((c) => c.tenantId === tenantId).length; }
  async listByTenant(params: ListCurriculumCoursesParams) {
    let items = [...this.courses.values()].filter((c) => c.tenantId === params.tenantId);
    if (params.onlyCourseIds) items = items.filter((c) => params.onlyCourseIds!.includes(c.id));
    if (params.status) items = items.filter((c) => c.status === params.status);
    const list: CurriculumCourseListItem[] = items.map((c) => ({ ...c, activeEnrollments: 0, classCount: 0 }));
    return { items: list, totalItems: list.length };
  }
  async create(input: { tenantId: string; strapiCourseId: string; name: string; learningType: 'sequential' | 'free_roam'; thumbnailUrl: string | null }) {
    if (this.failCreate) throw new Error('DB error');
    return this.add({ ...input, status: 'draft', totalLessons: 0 });
  }
  async update(id: string, patch: Partial<CurriculumCourse>) { const c = this.courses.get(id)!; for (const [k, v] of Object.entries(patch)) if (v !== undefined) (c as any)[k] = v; return c; }
  async setStatus(id: string, status: CourseStatus) { const c = this.courses.get(id)!; c.status = status; return c; }
  async setTotalLessons(id: string, n: number) { this.courses.get(id)!.totalLessons = n; }
  async setGradingRules(id: string, style: GradingPreset | null, rules: GradingRules) { const c = this.courses.get(id)!; c.gradingStyle = style; c.gradingRules = rules; return c; }
  async remove(id: string) { this.courses.delete(id); }
  async listAssignedCourseIds(_t: string, teacherId: string) { return this.assigned[teacherId] ?? []; }
  async getUsage() { return this.usage; }
  async hasLearnerActivity() { return this.learnerActivity; }
}

export function makeWorld() {
  const context = new FakeContextStore();
  const progress = new FakeProgressStore();
  const submissions = new FakeSubmissionStore(context);
  const content = new FakeContentGateway().seed();
  const reports = new FakeReportStore();
  const files = new FakeFileStorage();
  context.add(makeContext());
  return { context, progress, submissions, content, reports, files, deps: { context, progress, submissions, content } };
}
