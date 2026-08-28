import { z } from 'zod';

export const forgotPasswordSchema = z.object({
  email: z.string({ message: 'Email harus berupa teks' }).email('Format email tidak valid'),
});

export const resetPasswordSchema = z
  .object({
    email: z.string({ message: 'Email harus berupa teks' }).email('Format email tidak valid'),
    otp: z
      .string({ message: 'Kode OTP wajib diisi' })
      .length(6, 'Kode OTP harus 6 digit')
      .regex(/^\d{6}$/, 'Kode OTP harus berupa angka'),
    newPassword: z.string({ message: 'Password harus berupa teks' }).min(8, 'Password minimal 8 karakter'),
    confirmPassword: z.string({ message: 'Konfirmasi password harus berupa teks' }),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Konfirmasi password tidak sama dengan password baru',
    path: ['confirmPassword'],
  });