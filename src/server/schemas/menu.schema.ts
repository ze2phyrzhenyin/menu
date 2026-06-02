import { z } from "zod";
import { centsSchema, localeSchema } from "@/lib/validation";

const translatedTextSchema = z.object({
  locale: localeSchema,
  name: z.string().min(1).max(120),
  description: z.string().min(1).max(1000),
  highlights: z.string().max(500).optional()
});

const menuModifierOptionInputSchema = z.object({
  name: z.string().trim().min(1).max(180),
  priceDeltaCents: z.number().int().min(0).max(100000).default(0),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0)
});

const menuModifierInputSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    type: z.string().trim().min(1).max(60).default("single_choice"),
    isRequired: z.boolean().default(true),
    minChoices: z.number().int().min(0).max(20).default(1),
    maxChoices: z.number().int().min(1).max(20).default(1),
    options: z.array(menuModifierOptionInputSchema).min(1).max(40)
  })
  .refine((modifier) => modifier.maxChoices >= modifier.minChoices, {
    message: "maxChoices must be greater than or equal to minChoices",
    path: ["maxChoices"]
  });

const imageUrlSchema = z
  .string()
  .trim()
  .refine(
    (value) => {
      if (value.startsWith("/") && !value.startsWith("//")) return true;
      return z.string().url().safeParse(value).success;
    },
    { message: "imageUrl must be an absolute URL or an app-relative path" }
  );

export const menuItemInputSchema = z.object({
  categoryId: z.string().min(1),
  sku: z.string().max(80).optional(),
  basePriceCents: centsSchema,
  taxRateId: z.string().min(1),
  sortOrder: z.number().int().min(0).default(0),
  translations: z.array(translatedTextSchema).min(1),
  allergenIds: z.array(z.string().min(1)).default([]),
  tagIds: z.array(z.string().min(1)).default([]),
  isActive: z.boolean().default(true),
  isSoldOut: z.boolean().default(false),
  isRecommended: z.boolean().default(false),
  isSignature: z.boolean().default(false),
  isNew: z.boolean().default(false),
  isAlcohol: z.boolean().default(false),
  spiceLevel: z.number().int().min(0).max(5).default(0),
  imageUrl: imageUrlSchema.optional(),
  modifiers: z.array(menuModifierInputSchema).max(12).default([])
});

export const categoryInputSchema = z.object({
  sortOrder: z.number().int().min(0).default(0),
  translations: z
    .array(
      z.object({
        locale: localeSchema,
        name: z.string().min(1).max(120),
        description: z.string().max(500).optional()
      })
    )
    .min(1)
});

export const availabilityUpdateSchema = z.object({
  isSoldOut: z.boolean().optional(),
  isActive: z.boolean().optional()
});

export const complianceReviewStatusSchema = z.enum(["NEEDS_REVIEW", "CONFIRMED", "REJECTED"]);

export const menuItemComplianceReviewInputSchema = z.object({
  allergenStatus: complianceReviewStatusSchema,
  dietaryTagStatus: complianceReviewStatusSchema,
  tvaStatus: complianceReviewStatusSchema,
  notes: z.string().max(2000).optional()
});
