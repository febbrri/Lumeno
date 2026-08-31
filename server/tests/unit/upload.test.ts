import { describe, it, expect } from 'vitest';
import { isAllowedLogoMimeType } from '@/presentation/middleware/uploadMiddleware';

describe('Fitur Upload Logo - validasi tipe file', () => {
  it('nerima PNG, JPEG, WEBP', () => {
    expect(isAllowedLogoMimeType('image/png')).toBe(true);
    expect(isAllowedLogoMimeType('image/jpeg')).toBe(true);
    expect(isAllowedLogoMimeType('image/webp')).toBe(true);
  });

  it('nolak tipe file lain, termasuk yang keliatan mirip gambar', () => {
    expect(isAllowedLogoMimeType('image/svg+xml')).toBe(false);
    expect(isAllowedLogoMimeType('image/gif')).toBe(false);
    expect(isAllowedLogoMimeType('application/pdf')).toBe(false);
    expect(isAllowedLogoMimeType('text/html')).toBe(false);
    expect(isAllowedLogoMimeType('application/x-php')).toBe(false);
  });
});
