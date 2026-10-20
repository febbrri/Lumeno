export const STORAGE_AREAS = ['materials', 'submissions'] as const;
export type StorageArea = (typeof STORAGE_AREAS)[number];

const MB = 1024 * 1024;

export interface AreaPolicy {
  maxBytes: number;
  mimeTypes: Record<string, string>; 
}

const DOCUMENT_TYPES: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'application/zip': '.zip',
  'application/x-zip-compressed': '.zip',
  'text/plain': '.txt',
  'text/csv': '.csv',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

export const AREA_POLICIES: Record<StorageArea, AreaPolicy> = {
  materials: { maxBytes: 25 * MB, mimeTypes: { ...DOCUMENT_TYPES, 'video/mp4': '.mp4' } },
  submissions: { maxBytes: 10 * MB, mimeTypes: DOCUMENT_TYPES },
};

export const COVER_MAX_BYTES = 2 * MB;
export const COVER_MIME_TYPES: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

export const MATERIAL_KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]{2,5}$/;
export const SUBMISSION_KEY_PATTERN = /^[0-9a-f-]{36}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]{2,5}$/;

export function isValidStorageKey(area: StorageArea, key: string): boolean {
  return (area === 'materials' ? MATERIAL_KEY_PATTERN : SUBMISSION_KEY_PATTERN).test(key);
}

export function safeDownloadName(name: string | undefined, fallback: string): string {
  const cleaned = (name ?? '').replace(/[^\p{L}\p{N}._ -]/gu, '').trim().slice(0, 120);
  return cleaned.length > 0 ? cleaned : fallback;
}

export interface FileStoragePort {
  exists(tenantId: string, area: StorageArea, key: string): Promise<boolean>;
  absolutePath(tenantId: string, area: StorageArea, key: string): string;
}

export function matchesSignature(mime: string, head: Buffer): boolean {
  const startsWith = (bytes: number[], offset = 0) => bytes.every((byte, index) => head[offset + index] === byte);
  switch (mime) {
    case 'application/pdf':
      return startsWith([0x25, 0x50, 0x44, 0x46]);
    case 'image/png':
      return startsWith([0x89, 0x50, 0x4e, 0x47]);
    case 'image/jpeg':
      return startsWith([0xff, 0xd8, 0xff]);
    case 'image/webp':
      return startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8);
    case 'application/zip':
    case 'application/x-zip-compressed':
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    case 'application/vnd.openxmlformats-officedocument.presentationml.presentation':
    case 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
      return startsWith([0x50, 0x4b, 0x03, 0x04]);
    case 'application/msword':
      return startsWith([0xd0, 0xcf, 0x11, 0xe0]);
    case 'video/mp4':
      return startsWith([0x66, 0x74, 0x79, 0x70], 4);
    case 'text/plain':
    case 'text/csv':
      return !head.includes(0x00);
    default:
      return false;
  }
}
