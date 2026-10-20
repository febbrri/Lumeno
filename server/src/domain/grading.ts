export const GRADING_PRESETS = ['milestone', 'portfolio', 'pre_post', 'competency'] as const;
export type GradingPreset = (typeof GRADING_PRESETS)[number];

export const GRADING_PRESET_LABELS: Record<GradingPreset, string> = {
  milestone: 'Academic / Milestone',
  portfolio: 'Portfolio / Capstone',
  pre_post: 'Corporate / Pre-Post',
  competency: 'Matriks Competency',
};

export const WEIGHT_TOTAL = 100;
const WEIGHT_TOLERANCE = 0.01;

export interface WeightItem {
  lessonId: string;
  weight: number;
}

export interface WeightedRules {
  items: WeightItem[];
}

export interface PrePostRules {
  preLessonId: string;
  postLessonId: string;
}

export interface CompetencySkill {
  code: string;
  name: string;
}

export interface CompetencyRules {
  skills: CompetencySkill[];
  lessonSkills: Array<{ lessonId: string; skillCodes: string[] }>;
}

export interface GradingRules {
  milestone?: WeightedRules;
  portfolio?: WeightedRules;
  pre_post?: PrePostRules;
  competency?: CompetencyRules;
}

export function isGradingPreset(value: unknown): value is GradingPreset {
  return typeof value === 'string' && (GRADING_PRESETS as readonly string[]).includes(value);
}

export function sumWeights(items: readonly WeightItem[]): number {
  return Math.round(items.reduce((sum, item) => sum + item.weight, 0) * 100) / 100;
}

export function weightsAreComplete(items: readonly WeightItem[]): boolean {
  return Math.abs(sumWeights(items) - WEIGHT_TOTAL) <= WEIGHT_TOLERANCE;
}

export function referencedLessonIds(preset: GradingPreset, rules: GradingRules): string[] {
  switch (preset) {
    case 'milestone':
    case 'portfolio':
      return (rules[preset]?.items ?? []).map((item) => item.lessonId);
    case 'pre_post':
      return rules.pre_post ? [rules.pre_post.preLessonId, rules.pre_post.postLessonId] : [];
    case 'competency':
      return (rules.competency?.lessonSkills ?? []).map((entry) => entry.lessonId);
  }
}

export function parseGradingRules(raw: unknown): GradingRules {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const source = raw as Record<string, unknown>;
  const rules: GradingRules = {};

  for (const preset of ['milestone', 'portfolio'] as const) {
    const candidate = source[preset];
    if (typeof candidate === 'object' && candidate !== null && Array.isArray((candidate as { items?: unknown }).items)) {
      const items: WeightItem[] = [];
      for (const item of (candidate as { items: unknown[] }).items) {
        if (typeof item === 'object' && item !== null) {
          const { lessonId, weight } = item as Record<string, unknown>;
          if (typeof lessonId === 'string' && typeof weight === 'number' && Number.isFinite(weight)) {
            items.push({ lessonId, weight });
          }
        }
      }
      rules[preset] = { items };
    }
  }

  const prePost = source.pre_post;
  if (typeof prePost === 'object' && prePost !== null) {
    const { preLessonId, postLessonId } = prePost as Record<string, unknown>;
    if (typeof preLessonId === 'string' && typeof postLessonId === 'string') {
      rules.pre_post = { preLessonId, postLessonId };
    }
  }

  const competency = source.competency;
  if (typeof competency === 'object' && competency !== null) {
    const { skills, lessonSkills } = competency as Record<string, unknown>;
    const parsedSkills: CompetencySkill[] = [];
    if (Array.isArray(skills)) {
      for (const skill of skills) {
        if (typeof skill === 'object' && skill !== null) {
          const { code, name } = skill as Record<string, unknown>;
          if (typeof code === 'string' && typeof name === 'string') parsedSkills.push({ code, name });
        }
      }
    }
    const parsedLessonSkills: Array<{ lessonId: string; skillCodes: string[] }> = [];
    if (Array.isArray(lessonSkills)) {
      for (const entry of lessonSkills) {
        if (typeof entry === 'object' && entry !== null) {
          const { lessonId, skillCodes } = entry as Record<string, unknown>;
          if (typeof lessonId === 'string' && Array.isArray(skillCodes)) {
            parsedLessonSkills.push({ lessonId, skillCodes: skillCodes.filter((code): code is string => typeof code === 'string') });
          }
        }
      }
    }
    rules.competency = { skills: parsedSkills, lessonSkills: parsedLessonSkills };
  }

  return rules;
}

export interface LessonResult {
  lessonId: string;
  title: string;
  percent: number | null;
}

export interface ReportContext {
  student: { id: string; name: string };
  course: { id: string; name: string };
  classInfo: { id: string; name: string } | null;
  teacher: { id: string; name: string };
  generatedAt: Date;
}

export interface ReportComponent {
  lessonId: string;
  title: string;
  weight: number;
  percent: number | null;
  weighted: number | null;
}

export interface SkillScore {
  code: string;
  name: string;
  score: number | null;
  source: 'computed' | 'mentor' | 'none';
}

export interface ReportBuildInput {
  style: GradingPreset;
  rules: GradingRules;
  results: ReadonlyMap<string, LessonResult>;
  lessonTitles: ReadonlyMap<string, string>;
  skillOverrides?: Readonly<Record<string, number>> | undefined;
  mentorNotes: string | null;
  context: ReportContext;
}

export interface ReportBuildResult {
  metadata: Record<string, unknown>;
  finalScore: number | null;
  missing: string[];
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

function baseMetadata(input: ReportBuildInput): Record<string, unknown> {
  const { context } = input;
  return {
    version: 1,
    style: input.style,
    styleLabel: GRADING_PRESET_LABELS[input.style],
    generatedAt: context.generatedAt.toISOString(),
    student: context.student,
    course: context.course,
    class: context.classInfo,
    teacher: context.teacher,
    mentorNotes: input.mentorNotes,
  };
}

function titleOf(input: ReportBuildInput, lessonId: string): string {
  return input.results.get(lessonId)?.title ?? input.lessonTitles.get(lessonId) ?? lessonId;
}

export function buildReport(input: ReportBuildInput): ReportBuildResult {
  const missing: string[] = [];
  const metadata = baseMetadata(input);

  if (input.style === 'milestone' || input.style === 'portfolio') {
    const rules = input.rules[input.style];
    if (!rules || rules.items.length === 0) {
      return { metadata, finalScore: null, missing: ['Bobot penilaian course belum diatur'] };
    }

    const components: ReportComponent[] = rules.items.map((item) => {
      const percent = input.results.get(item.lessonId)?.percent ?? null;
      const title = titleOf(input, item.lessonId);
      if (percent === null) missing.push(`"${title}" belum dinilai`);
      return {
        lessonId: item.lessonId,
        title,
        weight: item.weight,
        percent: percent === null ? null : round2(percent),
        weighted: percent === null ? null : round2((percent * item.weight) / WEIGHT_TOTAL),
      };
    });

    const finalScore = missing.length === 0 ? round2(components.reduce((sum, c) => sum + (c.weighted ?? 0), 0)) : null;
    return { metadata: { ...metadata, components, finalScore }, finalScore, missing };
  }

  if (input.style === 'pre_post') {
    const rules = input.rules.pre_post;
    if (!rules) return { metadata, finalScore: null, missing: ['Penilaian Pre/Post course belum diatur'] };

    const pre = input.results.get(rules.preLessonId)?.percent ?? null;
    const post = input.results.get(rules.postLessonId)?.percent ?? null;
    if (pre === null) missing.push(`Pre-test "${titleOf(input, rules.preLessonId)}" belum dinilai`);
    if (post === null) missing.push(`Post-test "${titleOf(input, rules.postLessonId)}" belum dinilai`);

    const delta = pre !== null && post !== null ? round2(post - pre) : null;
    const finalScore = post === null ? null : round2(post);
    return {
      metadata: {
        ...metadata,
        pre: { lessonId: rules.preLessonId, title: titleOf(input, rules.preLessonId), score: pre === null ? null : round2(pre) },
        post: { lessonId: rules.postLessonId, title: titleOf(input, rules.postLessonId), score: post === null ? null : round2(post) },
        delta,
        finalScore,
      },
      finalScore: missing.length === 0 ? finalScore : null,
      missing,
    };
  }

  const rules = input.rules.competency;
  if (!rules || rules.skills.length === 0) {
    return { metadata, finalScore: null, missing: ['Matriks competency course belum diatur'] };
  }

  const skills: SkillScore[] = rules.skills.map((skill) => {
    const override = input.skillOverrides?.[skill.code];
    if (override !== undefined) return { code: skill.code, name: skill.name, score: round2(override), source: 'mentor' };

    const tagged = rules.lessonSkills.filter((entry) => entry.skillCodes.includes(skill.code));
    const percents = tagged
      .map((entry) => input.results.get(entry.lessonId)?.percent)
      .filter((percent): percent is number => typeof percent === 'number');
    if (percents.length === 0) return { code: skill.code, name: skill.name, score: null, source: 'none' };
    return { code: skill.code, name: skill.name, score: round2(percents.reduce((a, b) => a + b, 0) / percents.length), source: 'computed' };
  });

  for (const skill of skills) {
    if (skill.score === null) missing.push(`Skor skill "${skill.name}" belum ada (nilai tugas terkait atau isi manual)`);
  }

  const scored = skills.filter((skill): skill is SkillScore & { score: number } => skill.score !== null);
  const finalScore = scored.length > 0 ? round2(scored.reduce((sum, skill) => sum + skill.score, 0) / scored.length) : null;
  return {
    metadata: { ...metadata, skills, scale: { min: 0, max: 100 }, finalScore },
    finalScore: missing.length === 0 ? finalScore : null,
    missing,
  };
}

export function allReferencedLessonIds(rules: GradingRules): Set<string> {
  const ids = new Set<string>();
  for (const preset of GRADING_PRESETS) {
    for (const id of referencedLessonIds(preset, rules)) ids.add(id);
  }
  return ids;
}
