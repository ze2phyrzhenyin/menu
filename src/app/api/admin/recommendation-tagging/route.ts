import { canManageMenu } from "@/lib/permissions";
import { requireRestaurantActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { recommendationTaggingApplySchema } from "@/server/schemas/admin.schema";
import { writeAuditLog } from "@/server/services/audit.service";
import { DomainError } from "@/server/services/order.service";
import {
  applyRecommendationTagging,
  getRecommendationTaggingCandidates
} from "@/server/services/recommendation-tagging.service";

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "demo-bistro"
    });
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot inspect recommendation tagging candidates");
    const termKey = searchParams.get("termKey") ?? "avoid-cilantro";
    const tagging = await getRecommendationTaggingCandidates({ restaurantId, termKey });
    return ok({ tagging });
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
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot apply recommendation tagging");
    const body = recommendationTaggingApplySchema.parse(await request.json());
    const result = await applyRecommendationTagging({
      restaurantId,
      termKey: body.termKey,
      menuItemIds: body.menuItemIds
    });
    await writeAuditLog({
      restaurantId,
      userId: actor.id,
      action: "recommendation_tagging.apply",
      entityType: "RecommendationTagging",
      entityId: null,
      metadata: {
        termKey: result.termKey,
        menuItemCount: result.menuItemIds.length,
        menuItemIds: result.menuItemIds,
        appliedDietaryTagCodes: result.appliedDietaryTagCodes,
        appliedAllergenCodes: result.appliedAllergenCodes,
        createdMenuItemTagLinks: result.createdMenuItemTagLinks,
        createdMenuItemAllergenLinks: result.createdMenuItemAllergenLinks,
        reviewResetItemIds: result.reviewResetItemIds,
        reviewResetFields: result.reviewResetFields
      }
    });
    return ok({ result });
  } catch (error) {
    return handleRouteError(error);
  }
}
