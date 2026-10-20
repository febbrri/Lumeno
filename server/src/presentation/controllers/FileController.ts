import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { AppError } from '@/domain/errors';
import { FileAccessUseCase } from '@/application/use-cases/FileAccessUseCase';
import { safeDownloadName } from '@/domain/fileStorage';
import { actorFrom, contextStore, fileStorage, submissionStore } from '@/presentation/composition';
import { publicImageUrl } from '@/presentation/middleware/learningUploadMiddleware';

const access = () => new FileAccessUseCase(submissionStore, contextStore, fileStorage);
const tenantOf = (req: Request) => req.params.tenantId as string;

function displayName(originalName: string): string {
  return safeDownloadName(Buffer.from(originalName, 'latin1').toString('utf8'), 'file');
}

function sendFile(res: Response, file: { path: string; downloadName: string }): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, max-age=0, must-revalidate');
  res.download(file.path, safeDownloadName(file.downloadName, 'file'));
}

export class FileController {
  static uploadMaterial = (req: Request, res: Response) => {
    const file = req.file;
    if (!file) throw new AppError('File wajib diupload (field name: "file")', 400);
    res.status(201).json({
      success: true,
      message: 'File materi berhasil diupload',
      data: {
        fileKey: file.filename,
        fileName: displayName(file.originalname),
        size: file.size,
        mimeType: file.mimetype,
        fileUrl: `/api/tenants/${tenantOf(req)}/files/materials/${file.filename}`,
      },
    });
  };

  static uploadSubmission = (req: Request, res: Response) => {
    const file = req.file;
    if (!file) throw new AppError('File wajib diupload (field name: "file")', 400);
    res.status(201).json({
      success: true,
      message: 'File jawaban berhasil diupload. Kirim jawaban agar file ini terlampir',
      data: {
        fileKey: `${actorFrom(req).id}/${file.filename}`,
        fileName: displayName(file.originalname),
        fileSize: file.size,
        mimeType: file.mimetype,
      },
    });
  };

  static uploadImage = (req: Request, res: Response) => {
    const file = req.file;
    if (!file) throw new AppError('File gambar wajib diupload (field name: "file")', 400);
    res.status(201).json({
      success: true,
      message: 'Gambar berhasil diupload',
      data: { imageUrl: publicImageUrl(file.filename), size: file.size },
    });
  };

  static downloadMaterial = asyncHandler(async (req: Request, res: Response) => {
    const name = typeof req.query.name === 'string' ? safeDownloadName(req.query.name, '') || undefined : undefined;
    sendFile(res, await access().material(tenantOf(req), req.params.key as string, name));
  });

  static downloadSubmission = asyncHandler(async (req: Request, res: Response) => {
    sendFile(res, await access().submission(tenantOf(req), req.params.ownerId as string, req.params.key as string, actorFrom(req)));
  });
}
