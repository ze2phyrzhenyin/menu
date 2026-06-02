import { z } from "zod";
import { localeSchema, restaurantSlugSchema, tableCodeSchema } from "@/lib/validation";

export const recommendationRequestSchema = z.object({
  restaurantSlug: restaurantSlugSchema,
  tableCode: tableCodeSchema.optional(),
  sessionToken: z.string().min(16).max(256).optional(),
  locale: localeSchema.default("fr"),
  text: z.string().trim().max(1000).optional(),
  peopleCount: z.number().int().min(1).max(20).optional(),
  budgetCents: z.number().int().min(100).max(1000000).optional(),
  avoid: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  avoidAllergens: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  preferences: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  wantsSignature: z.boolean().optional(),
  maxSpiceLevel: z.number().int().min(0).max(5).optional()
});

export type RecommendationRequestInput = z.infer<typeof recommendationRequestSchema>;

export const recommendationFeedbackStatusSchema = z.enum(["useful", "not_useful"]);

export const recommendationFeedbackReasonSchema = z.enum([
  "over_budget",
  "missed_restriction",
  "too_spicy",
  "not_enough_food",
  "bad_combo",
  "item_unavailable_now"
]);

export const recommendationResultFeedbackInputSchema = z
  .object({
    status: recommendationFeedbackStatusSchema,
    reason: recommendationFeedbackReasonSchema.optional()
  })
  .strict()
  .superRefine((value, context) => {
    if (value.status === "not_useful" && !value.reason) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "A structured reason is required for not useful feedback"
      });
    }
    if (value.status === "useful" && value.reason) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "Useful feedback must not include a negative reason"
      });
    }
  });

export const recommendationFeedbackFilterStatusSchema = z.enum(["useful", "not_useful", "none"]);

export type RecommendationFeedbackStatusInput = z.infer<typeof recommendationFeedbackStatusSchema>;
export type RecommendationFeedbackReasonInput = z.infer<typeof recommendationFeedbackReasonSchema>;
export type RecommendationResultFeedbackInput = z.infer<typeof recommendationResultFeedbackInputSchema>;
export type RecommendationFeedbackFilterStatusInput = z.infer<typeof recommendationFeedbackFilterStatusSchema>;
