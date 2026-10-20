import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { LocalFileStorage, areaDirectory, storageRoot } from '@/infrastructure/storage/LocalFileStorage';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OWNER = '22222222-2222-4222-8222-222222222222';
const MATERIAL_KEY = '33333333-3333-4333-8333-333333333333.pdf';
const SUBMISSION_KEY = `${OWNER}/44444444-4444-4444-8444-444444444444.docx`;

let root: string;
let previous: string | undefined;
const storage = new LocalFileStorage();

beforeAll(() => {
  previous = process.env.STORAGE_DIR;
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'lumeno-storage-'));
  process.env.STORAGE_DIR = root;

  fs.mkdirSync(areaDirectory(TENANT, 'materials'), { recursive: true });
  fs.writeFileSync(path.join(areaDirectory(TENANT, 'materials'), MATERIAL_KEY), 'pdf');
  fs.mkdirSync(path.join(areaDirectory(TENANT, 'submissions'), OWNER), { recursive: true });
  fs.writeFileSync(path.join(areaDirectory(TENANT, 'submissions'), SUBMISSION_KEY), 'doc');
});

afterAll(() => {
  if (previous === undefined) delete process.env.STORAGE_DIR;
  else process.env.STORAGE_DIR = previous;
  fs.rmSync(root, { recursive: true, force: true });
});

describe('LocalFileStorage', () => {
  it('memakai STORAGE_DIR bila diisi, dan folder storage di cwd bila tidak', () => {
    expect(storageRoot()).toBe(path.resolve(root));
    const saved = process.env.STORAGE_DIR;
    delete process.env.STORAGE_DIR;
    expect(storageRoot()).toBe(path.join(process.cwd(), 'storage'));
    process.env.STORAGE_DIR = saved;
  });

  it('menyusun folder per tenant dan area', () => {
    expect(areaDirectory(TENANT, 'materials')).toBe(path.join(root, 'tenants', TENANT, 'materials'));
    expect(areaDirectory(TENANT, 'submissions')).toBe(path.join(root, 'tenants', TENANT, 'submissions'));
  });

  it('exists: true untuk file yang ada (materi dan jawaban murid)', async () => {
    expect(await storage.exists(TENANT, 'materials', MATERIAL_KEY)).toBe(true);
    expect(await storage.exists(TENANT, 'submissions', SUBMISSION_KEY)).toBe(true);
  });

  it('exists: false untuk file yang tidak ada, folder, atau tenant lain', async () => {
    expect(await storage.exists(TENANT, 'materials', '55555555-5555-4555-8555-555555555555.pdf')).toBe(false);
    expect(await storage.exists(TENANT, 'submissions', OWNER)).toBe(false);
    expect(await storage.exists('99999999-9999-4999-8999-999999999999', 'materials', MATERIAL_KEY)).toBe(false);
  });

  it('exists: false (bukan error) untuk key atau tenant yang mencoba keluar folder', async () => {
    expect(await storage.exists(TENANT, 'materials', '../../etc/passwd')).toBe(false);
    expect(await storage.exists(TENANT, 'materials', `..${path.sep}${TENANT}${path.sep}materials${path.sep}${MATERIAL_KEY}`)).toBe(false);
    expect(await storage.exists(TENANT, 'materials', '/etc/passwd')).toBe(false);
    expect(await storage.exists('../other', 'materials', MATERIAL_KEY)).toBe(false);
  });

  it('absolutePath: mengarah ke file di dalam folder area', () => {
    expect(storage.absolutePath(TENANT, 'materials', MATERIAL_KEY)).toBe(path.join(root, 'tenants', TENANT, 'materials', MATERIAL_KEY));
    expect(storage.absolutePath(TENANT, 'submissions', SUBMISSION_KEY)).toBe(path.join(root, 'tenants', TENANT, 'submissions', OWNER, SUBMISSION_KEY.split('/')[1]!));
  });

  it('absolutePath dan areaDirectory menolak tenant/key berbahaya', () => {
    expect(() => storage.absolutePath(TENANT, 'materials', '../../secret.txt')).toThrow('Kunci file tidak valid');
    expect(() => storage.absolutePath(TENANT, 'materials', '/etc/passwd')).toThrow('Kunci file tidak valid');
    expect(() => storage.absolutePath(TENANT, 'materials', 'a\0b.pdf')).toThrow('Kunci file tidak valid');
    expect(() => storage.absolutePath(TENANT, 'materials', '')).toThrow('Kunci file tidak valid');
    expect(() => areaDirectory('../escape', 'materials')).toThrow('Tenant tidak valid');
    expect(() => areaDirectory('a/b', 'materials')).toThrow('Tenant tidak valid');
    expect(() => areaDirectory('', 'materials')).toThrow('Tenant tidak valid');
    expect(() => areaDirectory(TENANT, 'logos' as never)).toThrow('Area penyimpanan tidak valid');
  });
});
