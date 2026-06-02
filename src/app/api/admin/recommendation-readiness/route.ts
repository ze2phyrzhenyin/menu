import { canManageMenu } from "@/lib/permissions";
import { requireRestaurantActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { recommendationReadinessCompleteSchema } from "@/server/schemas/admin.schema";
import { writeAuditLog } from "@/server/services/audit.service";
import { DomainError } from "@/server/services/order.service";
import {
  completeRecommendationReadiness,
  getRecommendationReadiness
} from "@/server/services/recommendation-readiness.service";

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "demo-bistro"
    });
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot inspect recommendation readiness");
    const readiness = await getRecommendationReadiness();
    return ok({ readiness });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "demo-bistro"
    });
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot complete recommendation readiness");
    const body = recommendationReadinessCompleteSchema.parse(await request.json().catch(() => ({})));
    const result = await completeRecommendationReadiness(body);
    await writeAuditLog({
      restaurantId,
      userId: actor.id,
      action: "recommendation_readiness.complete",
      entityType: "RecommendationReadiness",
      entityId: null,
      metadata: {
        termKeys: body.termKeys ?? null,
        createdDietaryTagCodes: result.created.dietaryTags.map((tag) => tag.code),
        createdAllergenCodes: result.created.allergens.map((allergen) => allergen.code),
        ready: result.readiness.ready,
        missingTerms: result.readiness.missingTerms
      }
    });
    return ok(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
