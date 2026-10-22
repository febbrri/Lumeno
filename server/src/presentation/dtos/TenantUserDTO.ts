import { z } from 'zod';
import { MANAGED_USER_ROLES, USER_GROUP_VALUES, USER_STATUS_VALUES } from '@/domain/users';
import { passwordPolicy } from '@/presentation/dtos/ProfileDTO';

const nameSchema = z.string({ message: 'Nama harus berupa teks' }).trim().min(3, 'Nama minimal 3 karakter').max(255, 'Nama maksimal 255 karakter');
const emailSchema = z.string({ message: 'Email harus berupa teks' }).trim().toLowerCase().email('Format email tidak valid').max(255, 'Email maksimal 255 karakter');
const roleSchema = z.enum(MANAGED_USER_ROLES, { message: `role harus salah satu dari: ${MANAGED_USER_ROLES.join(', ')}` });

export const listTenantUsersQuerySchema = z.object({
  group: z.enum(USER_GROUP_VALUES, { message: `group harus salah satu dari: ${USER_GROUP_VALUES.join(', ')}` }).optional(),
  status: z.enum(USER_STATUS_VALUES, { message: `status harus salah satu dari: ${USER_STATUS_VALUES.join(', ')}` }).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const createTenantUserSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordPolicy('Password'),
  role: roleSchema,
});

export const updateTenantUserSchema = z
  .object({
    name: nameSchema.optional(),
    email: emailSchema.optional(),
    role: roleSchema.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi: name, email, atau role',
  });

export const resetTenantUserPasswordSchema = z.object({
  newPassword: passwordPolicy('Password baru'),
});

export const updateTenantUserStatusSchema = z.object({
  status: z.enum(USER_STATUS_VALUES, { message: `status harus salah satu dari: ${USER_STATUS_VALUES.join(', ')}` }),
});
