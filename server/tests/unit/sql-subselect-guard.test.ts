import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const REPOSITORY_DIR = join(__dirname, '../../src/infrastructure/repositories');
const SUBSELECT_WITH_INTERPOLATION = /sql(?:<[^>]*>)?`[^`]*\(\s*select[^`]*\$\{\s*[A-Za-z_]\w*\.[A-Za-z_]\w*\s*\}[^`]*`/i;

describe('Penjaga SQL mentah di repository', () => {
  const files = readdirSync(REPOSITORY_DIR).filter((name) => name.endsWith('.ts'));

  it('ada repository yang diperiksa', () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it.each(files)('%s: subselect mentah tidak boleh menginterpolasi kolom drizzle (di query single-table, kolom tidak diberi prefix tabel dan terbaca sebagai kolom subselect)', (file) => {
    const source = readFileSync(join(REPOSITORY_DIR, file), 'utf8');
    expect(SUBSELECT_WITH_INTERPOLATION.test(source)).toBe(false);
  });

  it('pola penjaga benar-benar mendeteksi bentuk yang salah dan membiarkan bentuk yang benar', () => {
    const buruk = "sql<number>`(select count(*) from enrollments e where e.course_id = ${courses.id})`";
    const baik = "sql<number>`(select count(*) from enrollments e where e.course_id = courses.id)`";
    expect(SUBSELECT_WITH_INTERPOLATION.test(buruk)).toBe(true);
    expect(SUBSELECT_WITH_INTERPOLATION.test(baik)).toBe(false);
  });
});
