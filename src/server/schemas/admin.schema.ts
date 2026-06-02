import { z } from "zod";
import { centsSchema, localeSchema } from "@/lib/validation";

export const userInputSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(120),
  role: z.enum(["OWNER", "MANAGER", "WAITER", "KITCHEN", "ADMIN", "SUPER_ADMIN"]),
  initialPassword: z.string().min(12).max(256)
});

export const userUpdateSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  role: z.enum(["OWNER", "MANAGER", "WAITER", "KITCHEN", "ADMIN", "SUPER_ADMIN"]).optional(),
  isActive: z.boolean().optional(),
  newPassword: z.string().min(12).max(256).optional()
});

export const taxRateInputSchema = z.object({
  name: z.string().min(1).max(80),
  rate: z.string().regex(/^0\.\d{4}$/),
  country: z.string().length(2).default("FR"),
  active: z.boolean().default(true)
});

export const allergenInputSchema = z.object({
  code: z.string().min(1).max(80),
  nameFr: z.string().min(1),
  nameEn: z.string().min(1),
  nameZh: z.string().min(1),
  isEuMajor: z.boolean().default(true)
});

export const recommendationReadinessCompleteSchema = z.object({
  termKeys: z.array(z.string().trim().min(1).max(80)).max(50).optional()
});

export const recommendationTaggingApplySchema = z.object({
  termKey: z.string().trim().min(1).max(80),
  menuItemIds: z.array(z.string().trim().min(1).max(120)).min(1).max(200)
});

export const adminPriceInputSchema = z.object({
  amountCents: centsSchema,
  locale: localeSchema.optional()
});
