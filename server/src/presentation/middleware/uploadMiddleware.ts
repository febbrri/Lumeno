import multer from 'multer';
import path from 'path';
import { randomUUID } from 'crypto';
import fs from 'fs';

const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'logos');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; 

export function isAllowedLogoMimeType(mimetype: string): boolean {
  return (ALLOWED_MIME_TYPES as readonly string[]).includes(mimetype);
}

const EXTENSION_BY_MIME_TYPE: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const extension = EXTENSION_BY_MIME_TYPE[file.mimetype] ?? '';
    cb(null, `${randomUUID()}${extension}`);
  },
});

export const uploadLogo = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedLogoMimeType(file.mimetype)) {
      cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'logo'));
      return;
    }
    cb(null, true);
  },
}).single('logo');

export function logoPublicUrl(filename: string): string {
  const baseUrl = process.env.BACKEND_URL ?? 'http://localhost:4000';
  return `${baseUrl}/uploads/logos/${filename}`;
}
