import { z } from 'zod';

const BCRYPT_MAX_BYTES = 72;

export const passwordPolicy = (label: string) =>
  z
    .string({ message: `${label} harus berupa teks` })
    .min(8, `${label} minimal 8 karakter`)
    .refine((value) => Buffer.byteLength(value, 'utf8') <= BCRYPT_MAX_BYTES, `${label} terlalu panjang (maksimal 72 byte)`)
    .regex(/[A-Za-z]/, `${label} harus mengandung huruf`)
    .regex(/\d/, `${label} harus mengandung angka`);

export const updateProfileSchema = z.object({
  name: z.string({ message: 'name wajib diisi' }).trim().min(2, 'name minimal 2 karakter').max(255, 'name maksimal 255 karakter'),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ message: 'Password saat ini wajib diisi' })
      .min(1, 'Password saat ini wajib diisi')
      .max(255, 'Password saat ini terlalu panjang'),
    newPassword: passwordPolicy('Password baru'),
    confirmPassword: z.string({ message: 'Konfirmasi password harus berupa teks' }),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Konfirmasi password tidak sama dengan password baru',
    path: ['confirmPassword'],
  });
