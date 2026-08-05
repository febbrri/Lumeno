import { z } from 'zod';

export const createTenantSchema = z.object({
  name: z.string({
    message: "Nama Tenant harus berupa teks",
  })
  .min(1, "Nama Tenant wajib diisi")
  .min(3, "Nama minimal 3 karakter"),
  
  slug: z.string({
    message: "Slug harus berupa teks",
  })
  .min(1, "Slug wajib diisi")
  .min(3, "Slug minimal 3 karakter")
  .regex(/^[a-z0-9-]+$/, "Slug hanya boleh berisi huruf kecil, angka, dan strip (-) tanpa spasi"),
});