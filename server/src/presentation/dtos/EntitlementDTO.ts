import { z } from 'zod';
import {
  BILLING_CYCLE_VALUES,
  FEATURE_TYPE_VALUES,
  PLAN_STATUS_VALUES,
  SUBSCRIPTION_STATUS_VALUES,
} from '@/domain/entitlements';

const featureValueSchema = z.union([z.boolean(), z.number(), z.string()], {
  message: 'value harus berupa boolean, number, atau string',
});

const planNameSchema = z.string({ message: 'name wajib diisi' }).trim().min(2, 'name minimal 2 karakter').max(255);

const planPriceSchema = z.coerce.number({ message: 'price wajib diisi' }).min(0, 'price tidak boleh negatif').max(99999999.99, 'price terlalu besar');

const billingCycleSchema = z
  .string({ message: 'billingCycle wajib diisi' })
  .trim()
  .toLowerCase()
  .pipe(z.enum(BILLING_CYCLE_VALUES, { message: `billingCycle harus salah satu dari: ${BILLING_CYCLE_VALUES.join(', ')}` }));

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
  name: planNameSchema,
  price: planPriceSchema,
  billingCycle: billingCycleSchema,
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

export const updatePlanSchema = z
  .object({
    name: planNameSchema.optional(),
    price: planPriceSchema.optional(),
    billingCycle: billingCycleSchema.optional(),
    description: z.string().max(1000).optional().nullable(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi: name, price, billingCycle, atau description',
  });

export const updatePlanStatusSchema = z.object({
  status: z.enum(PLAN_STATUS_VALUES, {
    message: `status harus salah satu dari: ${PLAN_STATUS_VALUES.join(', ')}`,
  }),
});

export const listPlansQuerySchema = z.object({
  status: z.enum(PLAN_STATUS_VALUES, {
    message: `status harus salah satu dari: ${PLAN_STATUS_VALUES.join(', ')}`,
  }).optional(),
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
