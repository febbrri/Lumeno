import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string({ message: 'Email harus berupa teks' }).email('Format email tidak valid'),
  password: z.string({ message: 'Password harus berupa teks' }).min(1, 'Password wajib diisi'),
});

export type LoginInput = z.infer<typeof loginSchema>;

