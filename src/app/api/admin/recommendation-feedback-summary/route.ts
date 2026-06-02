import { canManageMenu } from "@/lib/permissions";
import { requireRestaurantActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { DomainError } from "@/server/services/order.service";
import { getRecommendationFeedbackSummary } from "@/server/services/recommendation-feedback.service";

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "demo-bistro"
    });
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot inspect recommendation feedback");
    const summary = await getRecommendationFeedbackSummary({ restaurantId });
    return ok({ summary });
  } catch (error) {
    return handleRouteError(error);
  }
}
