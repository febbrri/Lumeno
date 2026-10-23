import { z } from 'zod';

const logoUrlSchema = z
  .string()
  .url('logoUrl harus berupa URL yang valid')
  .refine((value) => /^https?:\/\//i.test(value), 'logoUrl harus diawali http:// atau https://');

export const createTenantWithAdminSchema = z.object({
  name: z.string({ message: 'Nama Tenant harus berupa teks' })
    .min(3, 'Nama Tenant minimal 3 karakter'),

  slug: z.string({ message: 'Slug harus berupa teks' })
    .min(3, 'Slug minimal 3 karakter')
    .regex(/^[a-z0-9-]+$/, 'Slug hanya boleh berisi huruf kecil, angka, dan strip (-) tanpa spasi'),

  logoUrl: logoUrlSchema.optional().nullable(),

  description: z.string().max(1000, 'Deskripsi maksimal 1000 karakter').optional().nullable(),

  adminName: z.string({ message: 'Nama admin harus berupa teks' })
    .min(3, 'Nama admin minimal 3 karakter'),

  adminEmail: z.string({ message: 'Email admin harus berupa teks' })
    .email('Format email admin tidak valid'),

  adminPassword: z.string({ message: 'Password admin harus berupa teks' })
    .min(8, 'Password admin minimal 8 karakter'),

  planId: z.string({ message: 'planId wajib diisi' }).uuid('planId harus berupa UUID yang valid'),
});

export const checkTenantSlugSchema = z.object({
  slug: z.string().min(1, 'Slug wajib diisi'),
});

export const updateTenantStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED'], {
    message: 'Status harus salah satu dari: ACTIVE, SUSPENDED',
  }),
});

export const listTenantsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().trim().min(1).optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  sort: z.enum(['name_asc', 'name_desc', 'created_asc', 'created_desc']).optional(),
});

export const updateTenantSchema = z
  .object({
    name: z.string().min(3, 'Nama Tenant minimal 3 karakter').optional(),
    logoUrl: logoUrlSchema.optional().nullable(),
    description: z.string().max(1000, 'Deskripsi maksimal 1000 karakter').optional().nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal harus ada 1 field yang diubah (name, logoUrl, atau description)',
  });

export const addTenantStaffSchema = z.object({
  name: z.string({ message: 'Nama staff harus berupa teks' }).min(3, 'Nama staff minimal 3 karakter'),
  email: z.string({ message: 'Email staff harus berupa teks' }).email('Format email staff tidak valid'),
  password: z.string({ message: 'Password staff harus berupa teks' }).min(8, 'Password staff minimal 8 karakter'),
  role: z.enum(['tenant_admin', 'curriculum', 'teacher'], {
    message: 'role harus salah satu dari: tenant_admin, curriculum, teacher',
  }),
});

export const reserveTenantStorageSchema = z.object({
  additionalMb: z.coerce
    .number({ message: 'additionalMb wajib diisi' })
    .positive('additionalMb harus lebih dari 0'),
});
