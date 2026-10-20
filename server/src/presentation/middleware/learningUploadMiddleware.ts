import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { AppError } from '@/domain/errors';
import { AREA_POLICIES, COVER_MAX_BYTES, COVER_MIME_TYPES, matchesSignature } from '@/domain/fileStorage';
import type { StorageArea } from '@/domain/fileStorage';
import { areaDirectory } from '@/infrastructure/storage/LocalFileStorage';
import { ReserveTenantStorageUseCase } from '@/application/use-cases/ReserveTenantStorageUseCase';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';

const MB = 1024 * 1024;
const PUBLIC_IMAGE_DIR = path.join(process.cwd(), 'uploads', 'images');

function translateMulterError(error: unknown, maxBytes: number): Error {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') return new AppError(`Ukuran file maksimal ${Math.floor(maxBytes / MB)} MB`, 400);
    if (error.code === 'LIMIT_UNEXPECTED_FILE') return new AppError('Tipe file tidak didukung atau field upload salah (gunakan field "file")', 400);
    return new AppError('Gagal upload file', 400);
  }
  return error instanceof Error ? error : new Error('Gagal upload file');
}

async function readHead(filePath: string): Promise<Buffer> {
  const handle = await fs.promises.open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(512);
    const { bytesRead } = await handle.read(buffer, 0, 512, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

async function removeQuietly(filePath: string): Promise<void> {
  await fs.promises.unlink(filePath).catch(() => undefined);
}

function verifyAndReserve(): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const file = req.file;
    if (!file) return next(new AppError('File wajib diupload (field name: "file")', 400));

    try {
      if (!matchesSignature(file.mimetype, await readHead(file.path))) {
        throw new AppError('Isi file tidak sesuai dengan tipenya', 400);
      }

      const tenantId = req.params.tenantId as string;
      await new ReserveTenantStorageUseCase(new TenantRepository(), new EntitlementService(new EntitlementRepository())).execute({
        tenantId,
        additionalMb: Math.max(1, Math.ceil(file.size / MB)),
      });
      return next();
    } catch (error) {
      await removeQuietly(file.path);
      return next(error);
    }
  };
}

export function uploadPrivateFile(area: StorageArea): RequestHandler[] {
  const policy = AREA_POLICIES[area];

  const upload = multer({
    storage: multer.diskStorage({
      destination: (req, _file, cb) => {
        try {
          const base = areaDirectory(req.params.tenantId as string, area);
          const directory = area === 'submissions' ? path.join(base, (req.user as { id: string }).id) : base;
          fs.mkdirSync(directory, { recursive: true });
          cb(null, directory);
        } catch (error) {
          cb(error as Error, '');
        }
      },
      filename: (_req, file, cb) => cb(null, `${randomUUID()}${policy.mimeTypes[file.mimetype] ?? ''}`),
    }),
    limits: { fileSize: policy.maxBytes, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (policy.mimeTypes[file.mimetype]) return cb(null, true);
      return cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'file'));
    },
  }).single('file');

  const run: RequestHandler = (req, res, next) => {
    upload(req, res, (error: unknown) => (error ? next(translateMulterError(error, policy.maxBytes)) : next()));
  };
  return [run, verifyAndReserve()];
}

export function uploadPublicImage(): RequestHandler[] {
  fs.mkdirSync(PUBLIC_IMAGE_DIR, { recursive: true });

  const upload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, PUBLIC_IMAGE_DIR),
      filename: (_req, file, cb) => cb(null, `${randomUUID()}${COVER_MIME_TYPES[file.mimetype] ?? ''}`),
    }),
    limits: { fileSize: COVER_MAX_BYTES, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (COVER_MIME_TYPES[file.mimetype]) return cb(null, true);
      return cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'file'));
    },
  }).single('file');

  const run: RequestHandler = (req, res, next) => {
    upload(req, res, (error: unknown) => (error ? next(translateMulterError(error, COVER_MAX_BYTES)) : next()));
  };
  return [run, verifyAndReserve()];
}

export function publicImageUrl(filename: string): string {
  const baseUrl = process.env.BACKEND_URL ?? 'http://localhost:4000';
  return `${baseUrl}/uploads/images/${filename}`;
}
