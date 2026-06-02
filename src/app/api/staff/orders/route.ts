import { canAcceptOrders, canUpdateKitchenStatus } from "@/lib/permissions";
import { assertActorCanAccessRestaurant, requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { DomainError } from "@/server/services/order.service";
import { resolveRestaurantId } from "@/server/services/restaurant.service";
import { listStaffOrders } from "@/server/services/staff.service";

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const view = searchParams.get("view") === "kitchen" ? "kitchen" : "staff";
    const actor = await requireAuthActor(request);
    const requestedRestaurantId = searchParams.get("restaurantId");
    const requestedRestaurantSlug = searchParams.get("restaurantSlug");
    const restaurantId =
      requestedRestaurantId || requestedRestaurantSlug
        ? await resolveRestaurantId({ restaurantId: requestedRestaurantId, restaurantSlug: requestedRestaurantSlug })
        : actor.restaurantId;
    if (!restaurantId) {
      throw new DomainError("VALIDATION_ERROR", "restaurantId or restaurantSlug is required for platform users");
    }
    assertActorCanAccessRestaurant(actor, restaurantId);
    if (view === "kitchen" ? !canUpdateKitchenStatus(actor.role) : !canAcceptOrders(actor.role)) {
      throw new DomainError("FORBIDDEN", "Actor cannot list operational orders");
    }
    const orders = await listStaffOrders({
      restaurantId,
      status: searchParams.get("status"),
      view
    });
    return ok({ orders });
  } catch (error) {
    return handleRouteError(error);
  }
}
