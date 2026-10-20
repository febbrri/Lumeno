import { describe, expect, it } from 'vitest';
import { AppError } from '@/domain/errors';
import {
  computeLessonStates, findResumeLesson, flattenSyllabus, gradeQuiz, isAssessmentType, neighbours, percentOf,
} from '@/domain/learning';
import type { FlatLesson, ProgressStatus } from '@/domain/learning';
import {
  allReferencedLessonIds, buildReport, isGradingPreset, parseGradingRules, sumWeights, weightsAreComplete,
} from '@/domain/grading';
import type { LessonResult, ReportContext } from '@/domain/grading';
import { parseAssignmentConfig, parseQuizConfig } from '@/domain/contentAuthoring';
import type { QuizConfig } from '@/domain/contentAuthoring';
import { sanitizeRichText, sanitizeRichTextOrNull, isHttpUrl } from '@/application/services/richText';
import { matchesSignature, isValidStorageKey, safeDownloadName } from '@/domain/fileStorage';

const lesson = (id: string, type: string | null = 'text'): FlatLesson => ({ id, title: id, lessonType: type, moduleId: 'm', moduleTitle: 'M', position: 0 });
const lessons = ['a', 'b', 'c', 'd'].map((id) => lesson(id));
const prog = (entries: Array<[string, ProgressStatus]>) => new Map(entries);

describe('Mesin pembelajaran: state lesson', () => {
  it('sequential: hanya lesson pertama yang terbuka, sisanya terkunci', () => {
    const states = computeLessonStates(lessons, prog([]), 'sequential');
    expect([...states.values()]).toEqual(['available', 'locked', 'locked', 'locked']);
  });

  it('sequential: lesson selesai membuka berikutnya; lesson yang sedang dikerjakan tetap "in_progress"', () => {
    const states = computeLessonStates(lessons, prog([['a', 'completed'], ['b', 'in_progress']]), 'sequential');
    expect([...states.values()]).toEqual(['completed', 'in_progress', 'locked', 'locked']);
  });

  it('sequential: lesson yang dilewati (belum selesai) tetap mengunci semua setelahnya, walau yang di belakang sudah "completed"', () => {
    const states = computeLessonStates(lessons, prog([['a', 'completed'], ['c', 'completed']]), 'sequential');
    expect([...states.values()]).toEqual(['completed', 'available', 'completed', 'locked']);
  });

  it('free_roam: tidak ada yang terkunci', () => {
    const states = computeLessonStates(lessons, prog([['b', 'completed']]), 'free_roam');
    expect([...states.values()]).toEqual(['available', 'completed', 'available', 'available']);
  });

  it('findResumeLesson: lesson aktif pertama; null bila semua selesai atau silabus kosong', () => {
    const s1 = computeLessonStates(lessons, prog([['a', 'completed']]), 'sequential');
    expect(findResumeLesson(lessons, s1)?.id).toBe('b');
    const all = computeLessonStates(lessons, prog(lessons.map((l) => [l.id, 'completed'] as [string, ProgressStatus])), 'sequential');
    expect(findResumeLesson(lessons, all)).toBeNull();
    expect(findResumeLesson([], new Map())).toBeNull();
  });

  it('neighbours: lesson pertama/terakhir/tidak dikenal', () => {
    expect(neighbours(lessons, 'a')).toEqual({ previousId: null, nextId: 'b' });
    expect(neighbours(lessons, 'd')).toEqual({ previousId: 'c', nextId: null });
    expect(neighbours(lessons, 'zzz')).toEqual({ previousId: null, nextId: null });
  });

  it('flattenSyllabus mengurutkan lintas bab dan memberi posisi global', () => {
    const flat = flattenSyllabus({
      totalLessons: 3,
      modules: [
        { id: 'm1', title: 'B1', order: 0, lessons: [{ id: 'x', title: 'X', order: 0, lessonType: 'text' }, { id: 'y', title: 'Y', order: 1, lessonType: 'quiz' }] },
        { id: 'm2', title: 'B2', order: 1, lessons: [{ id: 'z', title: 'Z', order: 0, lessonType: null }] },
      ],
    });
    expect(flat.map((l) => [l.id, l.position, l.moduleId])).toEqual([['x', 0, 'm1'], ['y', 1, 'm1'], ['z', 2, 'm2']]);
  });

  it('isAssessmentType / percentOf', () => {
    expect(isAssessmentType('quiz')).toBe(true);
    expect(isAssessmentType('assignment')).toBe(true);
    expect(isAssessmentType('text')).toBe(false);
    expect(isAssessmentType(null)).toBe(false);
    expect(percentOf(45, 50)).toBe(90);
    expect(percentOf(1, 3)).toBe(33.33);
    expect(percentOf(5, 0)).toBe(0);
  });
});

describe('Penilaian kuis otomatis', () => {
  const quiz: QuizConfig = {
    passingScore: 70,
    questions: [
      { id: 'q1', text: 'S1', explanation: 'Karena 2', options: [{ id: 'a', text: '1', correct: false }, { id: 'b', text: '2', correct: true }] },
      { id: 'q2', text: 'S2', explanation: null, options: [{ id: 'a', text: 'x', correct: true }, { id: 'b', text: 'y', correct: true }, { id: 'c', text: 'z', correct: false }] },
    ],
  };

  it('semua benar -> 100 dan lulus; hasil per soal memuat kunci jawaban + penjelasan', () => {
    const out = gradeQuiz(quiz, [{ questionId: 'q1', optionIds: ['b'] }, { questionId: 'q2', optionIds: ['b', 'a'] }]);
    expect(out).toMatchObject({ score: 100, correctCount: 2, total: 2, passed: true });
    expect(out.results[0]).toMatchObject({ correct: true, correctOptionIds: ['b'], explanation: 'Karena 2' });
  });

  it('jawaban pilihan ganda harus persis sama dengan kunci: sebagian benar dianggap salah', () => {
    const partial = gradeQuiz(quiz, [{ questionId: 'q1', optionIds: ['b'] }, { questionId: 'q2', optionIds: ['a'] }]);
    expect(partial.results[1]!.correct).toBe(false);
    const extra = gradeQuiz(quiz, [{ questionId: 'q1', optionIds: ['b'] }, { questionId: 'q2', optionIds: ['a', 'b', 'c'] }]);
    expect(extra.results[1]!.correct).toBe(false);
  });

  it('soal yang tidak dijawab dihitung salah; batas lulus bersifat inklusif', () => {
    const half = gradeQuiz(quiz, [{ questionId: 'q1', optionIds: ['b'] }]);
    expect(half).toMatchObject({ score: 50, passed: false });
    expect(gradeQuiz({ ...quiz, passingScore: 50 }, [{ questionId: 'q1', optionIds: ['b'] }]).passed).toBe(true);
  });

  it('pilihan yang dikirim dobel dihitung sekali', () => {
    const out = gradeQuiz(quiz, [{ questionId: 'q1', optionIds: ['b', 'b'] }, { questionId: 'q2', optionIds: ['a', 'b'] }]);
    expect(out.score).toBe(100);
  });

  it.each([
    ['soal yang tidak ada', [{ questionId: 'zzz', optionIds: [] }]],
    ['pilihan yang tidak ada', [{ questionId: 'q1', optionIds: ['nope'] }]],
    ['soal dijawab dua kali', [{ questionId: 'q1', optionIds: [] }, { questionId: 'q1', optionIds: [] }]],
  ])('menolak input: %s', (_label, answers) => {
    expect(() => gradeQuiz(quiz, answers)).toThrow(AppError);
  });

  it('kuis tanpa soal tidak pernah lulus', () => {
    expect(gradeQuiz({ passingScore: 0, questions: [] }, [])).toMatchObject({ score: 0, total: 0, passed: false });
  });
});

describe('Pembentuk rapor (buildReport)', () => {
  const context: ReportContext = {
    student: { id: 's', name: 'Andi' }, course: { id: 'c', name: 'Mat' }, classInfo: { id: 'k', name: 'Kelas A' },
    teacher: { id: 't', name: 'Bu Guru' }, generatedAt: new Date('2026-10-18T00:00:00Z'),
  };
  const results = (entries: Array<[string, number | null]>): Map<string, LessonResult> =>
    new Map(entries.map(([id, percent]) => [id, { lessonId: id, title: `Judul ${id}`, percent }]));
  const titles = new Map([['q', 'Kuis'], ['t', 'Tugas'], ['pre', 'Pre'], ['post', 'Post']]);
  const base = { lessonTitles: titles, mentorNotes: 'Catatan', context };

  it('milestone: nilai akhir = jumlah (persen x bobot); pembulatan 2 desimal', () => {
    const out = buildReport({ ...base, style: 'milestone', rules: { milestone: { items: [{ lessonId: 'q', weight: 33.33 }, { lessonId: 't', weight: 66.67 }] } }, results: results([['q', 77.77], ['t', 91.11]]) });
    expect(out.missing).toEqual([]);
    expect(out.finalScore).toBe(86.66); 
    expect(out.metadata).toMatchObject({ style: 'milestone', mentorNotes: 'Catatan', teacher: { name: 'Bu Guru' }, student: { name: 'Andi' } });
  });

  it('portfolio memakai mekanisme bobot yang sama', () => {
    const out = buildReport({ ...base, style: 'portfolio', rules: { portfolio: { items: [{ lessonId: 't', weight: 100 }] } }, results: results([['t', 80]]) });
    expect(out.finalScore).toBe(80);
  });

  it('komponen yang belum dinilai menghalangi penerbitan dan disebut namanya', () => {
    const out = buildReport({ ...base, style: 'milestone', rules: { milestone: { items: [{ lessonId: 'q', weight: 50 }, { lessonId: 't', weight: 50 }] } }, results: results([['q', 100], ['t', null]]) });
    expect(out.finalScore).toBeNull();
    expect(out.missing).toEqual(['"Judul t" belum dinilai']);
  });

  it('aturan belum diatur -> pesan jelas, bukan crash', () => {
    expect(buildReport({ ...base, style: 'milestone', rules: {}, results: results([]) }).missing[0]).toMatch(/Bobot penilaian/);
    expect(buildReport({ ...base, style: 'pre_post', rules: {}, results: results([]) }).missing[0]).toMatch(/Pre\/Post/);
    expect(buildReport({ ...base, style: 'competency', rules: {}, results: results([]) }).missing[0]).toMatch(/competency/);
  });

  it('pre/post: selisih (delta) dihitung, bisa negatif', () => {
    const rules = { pre_post: { preLessonId: 'pre', postLessonId: 'post' } };
    const up = buildReport({ ...base, style: 'pre_post', rules, results: results([['pre', 40], ['post', 85]]) });
    expect(up).toMatchObject({ finalScore: 85, missing: [] });
    expect(up.metadata).toMatchObject({ pre: { score: 40 }, post: { score: 85 }, delta: 45 });
    const down = buildReport({ ...base, style: 'pre_post', rules, results: results([['pre', 90], ['post', 70]]) });
    expect(down.metadata.delta).toBe(-20);
    const noPost = buildReport({ ...base, style: 'pre_post', rules, results: results([['pre', 90], ['post', null]]) });
    expect(noPost.missing).toEqual(['Post-test "Judul post" belum dinilai']);
    expect(noPost.finalScore).toBeNull();
  });

  const competency = { competency: { skills: [{ code: 'logika', name: 'Logika' }, { code: 'komunikasi', name: 'Komunikasi' }], lessonSkills: [{ lessonId: 'q', skillCodes: ['logika'] }, { lessonId: 't', skillCodes: ['logika', 'komunikasi'] }] } };

  it('competency: skor skill = rata-rata nilai lesson yang ditandai skill tersebut', () => {
    const out = buildReport({ ...base, style: 'competency', rules: competency, results: results([['q', 80], ['t', 60]]) });
    const skills = out.metadata.skills as Array<{ code: string; score: number; source: string }>;
    expect(skills.map((s) => [s.code, s.score, s.source])).toEqual([['logika', 70, 'computed'], ['komunikasi', 60, 'computed']]);
    expect(out.finalScore).toBe(65);
  });

  it('competency: nilai manual mentor menimpa hasil hitung; skill tanpa data -> tertahan sampai diisi', () => {
    const blocked = buildReport({ ...base, style: 'competency', rules: competency, results: results([['q', 80]]) });
    expect(blocked.missing).toEqual(['Skor skill "Komunikasi" belum ada (nilai tugas terkait atau isi manual)']);
    expect(blocked.finalScore).toBeNull();

    const filled = buildReport({ ...base, style: 'competency', rules: competency, results: results([['q', 80]]), skillOverrides: { komunikasi: 90, logika: 50 } });
    expect(filled.missing).toEqual([]);
    expect((filled.metadata.skills as Array<{ source: string }>).map((s) => s.source)).toEqual(['mentor', 'mentor']);
    expect(filled.finalScore).toBe(70);
  });
});

describe('Aturan penilaian: validasi & parsing', () => {
  it('total bobot toleran terhadap pembagian desimal (33.33 + 33.33 + 33.34)', () => {
    const ok = [{ lessonId: 'a', weight: 33.33 }, { lessonId: 'b', weight: 33.33 }, { lessonId: 'c', weight: 33.34 }];
    expect(sumWeights(ok)).toBe(100);
    expect(weightsAreComplete(ok)).toBe(true);
    expect(weightsAreComplete([{ lessonId: 'a', weight: 99.5 }])).toBe(false);
    expect(weightsAreComplete([])).toBe(false);
  });

  it('isGradingPreset', () => {
    expect(isGradingPreset('competency')).toBe(true);
    expect(isGradingPreset('lainnya')).toBe(false);
    expect(isGradingPreset(null)).toBe(false);
  });

  it('parseGradingRules menyaring data rusak dan tidak pernah melempar error', () => {
    expect(parseGradingRules(null)).toEqual({});
    expect(parseGradingRules('x')).toEqual({});
    expect(parseGradingRules([])).toEqual({});
    const parsed = parseGradingRules({
      milestone: { items: [{ lessonId: 'a', weight: 50 }, { lessonId: 5, weight: 'x' }, null] },
      pre_post: { preLessonId: 'p', postLessonId: 9 },
      competency: { skills: [{ code: 'k', name: 'K' }, { code: 1 }], lessonSkills: [{ lessonId: 'a', skillCodes: ['k', 2] }] },
    });
    expect(parsed.milestone).toEqual({ items: [{ lessonId: 'a', weight: 50 }] });
    expect(parsed.pre_post).toBeUndefined();
    expect(parsed.competency).toEqual({ skills: [{ code: 'k', name: 'K' }], lessonSkills: [{ lessonId: 'a', skillCodes: ['k'] }] });
  });

  it('allReferencedLessonIds mengumpulkan rujukan dari semua preset sekaligus', () => {
    const ids = allReferencedLessonIds({
      milestone: { items: [{ lessonId: 'a', weight: 100 }] },
      pre_post: { preLessonId: 'b', postLessonId: 'c' },
      competency: { skills: [], lessonSkills: [{ lessonId: 'd', skillCodes: [] }] },
    });
    expect([...ids].sort()).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('Konten dari CMS dibaca defensif', () => {
  it('parseQuizConfig: mengisi id yang hilang, membuang soal/pilihan rusak, membatasi passingScore', () => {
    const quiz = parseQuizConfig({
      passingScore: 500,
      questions: [
        { text: ' Soal A ', options: [{ text: 'x', correct: true }, { text: '', correct: false }, { text: 'y' }], explanation: '  ' },
        { text: '', options: [{ text: 'x' }] },
        { text: 'Tanpa opsi', options: [] },
        'sampah',
      ],
    });
    expect(quiz).toEqual({
      passingScore: 100,
      questions: [{ id: 'q1', text: 'Soal A', explanation: null, options: [{ id: 'o1', text: 'x', correct: true }, { id: 'o3', text: 'y', correct: false }] }],
    });
    expect(parseQuizConfig(null)).toBeNull();
    expect(parseQuizConfig({ questions: 'bukan array' })).toBeNull();
  });

  it('parseAssignmentConfig: default aman bila field hilang/salah', () => {
    expect(parseAssignmentConfig({})).toEqual({ maxScore: 100, submissionTypes: ['file', 'text', 'url'] });
    expect(parseAssignmentConfig({ maxScore: -5, submissionTypes: ['url', 'rahasia'] })).toEqual({ maxScore: 100, submissionTypes: ['url'] });
    expect(parseAssignmentConfig('x')).toBeNull();
  });
});

describe('Sanitasi rich text', () => {
  it('membuang script, event handler, dan skema berbahaya tetapi mempertahankan format biasa', () => {
    const dirty = '<h2>Judul</h2><p>Teks <strong>tebal</strong></p><script>alert(1)</script><img src="https://x/y.png" onerror="evil()"><a href="javascript:evil()">x</a><a href="https://ok.id" target="_blank">ok</a>';
    const clean = sanitizeRichText(dirty);
    expect(clean).toContain('<h2>Judul</h2>');
    expect(clean).toContain('<strong>tebal</strong>');
    expect(clean).not.toMatch(/script|onerror|javascript:/i);
    expect(clean).toContain('rel="noopener noreferrer"');
  });

  it('iframe hanya dari host video tepercaya; data: URL pada gambar ditolak', () => {
    expect(sanitizeRichText('<iframe src="https://www.youtube.com/embed/abc"></iframe>')).toContain('youtube.com/embed/abc');
    expect(sanitizeRichText('<iframe src="https://evil.example/x"></iframe>')).not.toContain('iframe');
    expect(sanitizeRichText('<iframe src="http://www.youtube.com/embed/abc"></iframe>')).not.toContain('iframe');
    expect(sanitizeRichText('<img src="data:image/png;base64,AAAA">')).not.toContain('data:');
  });

  it('OrNull: kosong / hanya tag terlarang -> null', () => {
    expect(sanitizeRichTextOrNull(undefined)).toBeNull();
    expect(sanitizeRichTextOrNull(null)).toBeNull();
    expect(sanitizeRichTextOrNull('<script>x</script>')).toBeNull();
    expect(sanitizeRichTextOrNull('<p>ok</p>')).toBe('<p>ok</p>');
  });

  it('isHttpUrl', () => {
    expect(isHttpUrl('https://a.id/x')).toBe(true);
    expect(isHttpUrl('http://a.id')).toBe(true);
    expect(isHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isHttpUrl('ftp://a.id')).toBe(false);
    expect(isHttpUrl('bukan url')).toBe(false);
  });
});

describe('Keamanan file', () => {
  const bytes = (...b: number[]) => Buffer.from(b);

  it('tanda tangan file harus cocok dengan MIME yang diklaim', () => {
    expect(matchesSignature('application/pdf', Buffer.from('%PDF-1.7'))).toBe(true);
    expect(matchesSignature('application/pdf', bytes(0x89, 0x50, 0x4e, 0x47))).toBe(false);
    expect(matchesSignature('image/png', bytes(0x89, 0x50, 0x4e, 0x47))).toBe(true);
    expect(matchesSignature('image/jpeg', bytes(0xff, 0xd8, 0xff, 0xe0))).toBe(true);
    expect(matchesSignature('image/webp', Buffer.from('RIFF\0\0\0\0WEBP'))).toBe(true);
    expect(matchesSignature('application/zip', bytes(0x50, 0x4b, 0x03, 0x04))).toBe(true);
    expect(matchesSignature('application/vnd.openxmlformats-officedocument.wordprocessingml.document', Buffer.from('%PDF'))).toBe(false);
    expect(matchesSignature('video/mp4', Buffer.from('\0\0\0\x18ftypmp42'))).toBe(true);
    expect(matchesSignature('text/plain', Buffer.from('halo dunia'))).toBe(true);
    expect(matchesSignature('text/plain', bytes(0x68, 0x00, 0x69))).toBe(false);
    expect(matchesSignature('application/x-msdownload', Buffer.from('MZ'))).toBe(false);
  });

  it('kunci penyimpanan menolak path traversal dan format sembarang', () => {
    const uuid = '8d6e2f3a-1b4c-4d5e-9f60-718293a4b5c6';
    expect(isValidStorageKey('materials', `${uuid}.pdf`)).toBe(true);
    expect(isValidStorageKey('materials', `../${uuid}.pdf`)).toBe(false);
    expect(isValidStorageKey('materials', `${uuid}/${uuid}.pdf`)).toBe(false);
    expect(isValidStorageKey('materials', 'passwd')).toBe(false);
    expect(isValidStorageKey('submissions', `${uuid}/${uuid}.pdf`)).toBe(true);
    expect(isValidStorageKey('submissions', `${uuid}.pdf`)).toBe(false);
    expect(isValidStorageKey('submissions', `${uuid}/../${uuid}.pdf`)).toBe(false);
  });

  it('safeDownloadName membuang karakter berbahaya (header injection) dan memakai fallback', () => {
    expect(safeDownloadName('Laporan "Akhir"\r\nX-Evil: 1.pdf', 'f')).not.toMatch(/[\r\n"]/);
    expect(safeDownloadName('Tugas Ñandú.pdf', 'f')).toBe('Tugas Ñandú.pdf');
    expect(safeDownloadName('///', 'cadangan')).toBe('cadangan');
    expect(safeDownloadName(undefined, 'cadangan')).toBe('cadangan');
  });
});
