import fs from 'fs';
import path from 'path';
import { AppError } from '@/domain/errors';
import { STORAGE_AREAS } from '@/domain/fileStorage';
import type { FileStoragePort, StorageArea } from '@/domain/fileStorage';

const SAFE_SEGMENT = /^[A-Za-z0-9_-]{1,64}$/;

export function storageRoot(): string {
  const configured = process.env.STORAGE_DIR?.trim();
  return configured ? path.resolve(configured) : path.join(process.cwd(), 'storage');
}

function assertTenantId(tenantId: string): void {
  if (!SAFE_SEGMENT.test(tenantId)) throw new AppError('Tenant tidak valid', 400);
}

function assertArea(area: string): asserts area is StorageArea {
  if (!(STORAGE_AREAS as readonly string[]).includes(area)) throw new AppError('Area penyimpanan tidak valid', 400);
}

export function areaDirectory(tenantId: string, area: StorageArea): string {
  assertTenantId(tenantId);
  assertArea(area);
  return path.join(storageRoot(), 'tenants', tenantId, area);
}

function resolveInside(tenantId: string, area: StorageArea, key: string): string {
  const base = areaDirectory(tenantId, area);
  if (key.length === 0 || key.includes('\0') || path.isAbsolute(key)) throw new AppError('Kunci file tidak valid', 400);
  const target = path.resolve(base, key);
  if (!target.startsWith(base + path.sep)) throw new AppError('Kunci file tidak valid', 400);
  return target;
}

export class LocalFileStorage implements FileStoragePort {
  async exists(tenantId: string, area: StorageArea, key: string): Promise<boolean> {
    let target: string;
    try {
      target = resolveInside(tenantId, area, key);
    } catch {
      return false;
    }
    try {
      return (await fs.promises.stat(target)).isFile();
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'ENOENT' || code === 'ENOTDIR') return false;
      throw error;
    }
  }

  absolutePath(tenantId: string, area: StorageArea, key: string): string {
    return resolveInside(tenantId, area, key);
  }
}

export const fileStorage: FileStoragePort = new LocalFileStorage();
