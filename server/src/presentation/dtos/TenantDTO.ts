import { z } from 'zod';

export const createTenantWithAdminSchema = z.object({
  name: z.string({ message: 'Nama Tenant harus berupa teks' })
    .min(3, 'Nama Tenant minimal 3 karakter'),

  slug: z.string({ message: 'Slug harus berupa teks' })
    .min(3, 'Slug minimal 3 karakter')
    .regex(/^[a-z0-9-]+$/, 'Slug hanya boleh berisi huruf kecil, angka, dan strip (-) tanpa spasi'),

  logoUrl: z.string().url('logoUrl harus berupa URL yang valid').optional().nullable(),

  description: z.string().max(1000, 'Deskripsi maksimal 1000 karakter').optional().nullable(),

  adminName: z.string({ message: 'Nama admin harus berupa teks' })
    .min(3, 'Nama admin minimal 3 karakter'),

  adminEmail: z.string({ message: 'Email admin harus berupa teks' })
    .email('Format email admin tidak valid'),

  adminPassword: z.string({ message: 'Password admin harus berupa teks' })
    .min(8, 'Password admin minimal 8 karakter'),
});

export const checkTenantSlugSchema = z.object({
  slug: z.string().min(1, 'Slug wajib diisi'),
});

export const updateTenantStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED'], {
    message: 'Status harus salah satu dari: ACTIVE, SUSPENDED',
  }),
});

// Layar Tenant Management - query buat tabel (pagination + search + filter)
export const listTenantsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().trim().min(1).optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
});

// Layar Tenant Management - aksi "Edit". Minimal 1 field harus dikirim.
export const updateTenantSchema = z
  .object({
    name: z.string().min(3, 'Nama Tenant minimal 3 karakter').optional(),
    logoUrl: z.string().url('logoUrl harus berupa URL yang valid').optional().nullable(),
    description: z.string().max(1000, 'Deskripsi maksimal 1000 karakter').optional().nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal harus ada 1 field yang diubah (name, logoUrl, atau description)',
  });
