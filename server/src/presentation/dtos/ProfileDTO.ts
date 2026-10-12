import { z } from 'zod';

const BCRYPT_MAX_BYTES = 72;

export const updateProfileSchema = z.object({
  name: z.string({ message: 'name wajib diisi' }).trim().min(2, 'name minimal 2 karakter').max(255, 'name maksimal 255 karakter'),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ message: 'Password saat ini wajib diisi' })
      .min(1, 'Password saat ini wajib diisi')
      .max(255, 'Password saat ini terlalu panjang'),
    newPassword: z
      .string({ message: 'Password baru harus berupa teks' })
      .min(8, 'Password baru minimal 8 karakter')
      .refine((value) => Buffer.byteLength(value, 'utf8') <= BCRYPT_MAX_BYTES, 'Password baru terlalu panjang (maksimal 72 byte)')
      .regex(/[A-Za-z]/, 'Password baru harus mengandung huruf')
      .regex(/\d/, 'Password baru harus mengandung angka'),
    confirmPassword: z.string({ message: 'Konfirmasi password harus berupa teks' }),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Konfirmasi password tidak sama dengan password baru',
    path: ['confirmPassword'],
  });
