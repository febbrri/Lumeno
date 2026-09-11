import { z } from 'zod';
import { FEATURE_TYPE_VALUES, SUBSCRIPTION_STATUS_VALUES } from '@/domain/entitlements';




const featureValueSchema = z.union([z.boolean(), z.number(), z.string()], {
  message: 'value harus berupa boolean, number, atau string',
});

export const createFeatureSchema = z.object({
  code: z
    .string({ message: 'code wajib diisi' })
    .min(2, 'code minimal 2 karakter')
    .max(255)
    .regex(/^[a-z][a-z0-9_]*$/, 'code hanya boleh huruf kecil, angka, dan underscore, serta diawali huruf'),
  name: z.string({ message: 'name wajib diisi' }).min(2, 'name minimal 2 karakter').max(255),
  description: z.string().max(1000).optional().nullable(),
  type: z.enum(FEATURE_TYPE_VALUES, {
    message: `type harus salah satu dari: ${FEATURE_TYPE_VALUES.join(', ')}`,
  }),
});

export const createPlanSchema = z.object({
  name: z.string({ message: 'name wajib diisi' }).min(2, 'name minimal 2 karakter').max(255),
  price: z.coerce.number({ message: 'price wajib diisi' }).min(0, 'price tidak boleh negatif'),
  billingCycle: z.string({ message: 'billingCycle wajib diisi' }).min(2, 'billingCycle minimal 2 karakter'),
  description: z.string().max(1000).optional().nullable(),
  features: z
    .array(
      z.object({
        featureCode: z.string().min(1, 'featureCode wajib diisi'),
        value: featureValueSchema,
      })
    )
    .optional(),
});

export const setPlanFeatureSchema = z.object({
  value: featureValueSchema,
});

export const createSubscriptionSchema = z.object({
  tenantId: z.string({ message: 'tenantId wajib diisi' }).uuid('tenantId harus berupa UUID yang valid'),
  planId: z.string({ message: 'planId wajib diisi' }).uuid('planId harus berupa UUID yang valid'),
  status: z.enum(SUBSCRIPTION_STATUS_VALUES).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

export const updateSubscriptionPlanSchema = z.object({
  planId: z.string({ message: 'planId wajib diisi' }).uuid('planId harus berupa UUID yang valid'),
});

export const updateSubscriptionStatusSchema = z.object({
  status: z.enum(SUBSCRIPTION_STATUS_VALUES, {
    message: `status harus salah satu dari: ${SUBSCRIPTION_STATUS_VALUES.join(', ')}`,
  }),
});

export const setSubscriptionOverrideSchema = z.object({
  value: featureValueSchema,
});
