import { z } from "zod";
import { canManageMenu } from "@/lib/permissions";
import { localeSchema, restaurantSlugSchema, tableCodeSchema } from "@/lib/validation";
import { requireRestaurantActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { recommendationFeedbackFilterStatusSchema, recommendationFeedbackReasonSchema } from "@/server/schemas/recommendation.schema";
import { DomainError } from "@/server/services/order.service";
import { listRecommendationAudit, recommendationAuditRetentionPolicy } from "@/server/services/recommendation-audit.service";

function emptyToUndefined(value: unknown) {
  return value === null || value === "" ? undefined : value;
}

const optionalDateParam = z.preprocess(emptyToUndefined, z.coerce.date().optional());

const optionalLimitParam = z.preprocess((value) => {
  if (value === null || value === "") return undefined;
  if (typeof value === "string") return Number(value);
  return value;
}, z.number().int().min(1).max(recommendationAuditRetentionPolicy.maxListLimit).optional());

const recommendationAuditQuerySchema = z
  .object({
    restaurantId: z.preprocess(emptyToUndefined, z.string().min(1).max(128).optional()),
    restaurantSlug: z.preprocess(emptyToUndefined, restaurantSlugSchema.optional()),
    limit: optionalLimitParam,
    createdFrom: optionalDateParam,
    createdTo: optionalDateParam,
    tableCode: z.preprocess(emptyToUndefined, tableCodeSchema.optional()),
    locale: z.preprocess(emptyToUndefined, localeSchema.optional()),
    feedbackStatus: z.preprocess(emptyToUndefined, recommendationFeedbackFilterStatusSchema.optional()),
    feedbackReason: z.preprocess(emptyToUndefined, recommendationFeedbackReasonSchema.optional())
  })
  .refine((query) => !query.createdFrom || !query.createdTo || query.createdFrom <= query.createdTo, {
    path: ["createdTo"],
    message: "createdTo must be after createdFrom"
  });

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const query = recommendationAuditQuerySchema.parse({
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "demo-bistro",
      limit: searchParams.get("limit"),
      createdFrom: searchParams.get("createdFrom"),
      createdTo: searchParams.get("createdTo"),
      tableCode: searchParams.get("tableCode"),
      locale: searchParams.get("locale"),
      feedbackStatus: searchParams.get("feedbackStatus"),
      feedbackReason: searchParams.get("feedbackReason")
    });
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: query.restaurantId,
      restaurantSlug: query.restaurantSlug ?? "demo-bistro"
    });
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot inspect recommendation requests");
    const requests = await listRecommendationAudit({
      restaurantId,
      limit: query.limit,
      createdFrom: query.createdFrom,
      createdTo: query.createdTo,
      tableCode: query.tableCode,
      locale: query.locale,
      feedbackStatus: query.feedbackStatus,
      feedbackReason: query.feedbackReason
    });
    return ok({ requests, retentionPolicy: recommendationAuditRetentionPolicy });
  } catch (error) {
    return handleRouteError(error);
  }
}
