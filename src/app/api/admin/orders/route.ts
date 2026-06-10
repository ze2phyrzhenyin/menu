import { canViewReports } from "@/lib/permissions";
import { requireRestaurantActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { listAdminOrders } from "@/server/services/admin.service";
import { DomainError } from "@/server/services/order.service";

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "au-gascon"
    });
    if (!canViewReports(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot view order history");
    const orders = await listAdminOrders({
      restaurantId,
      status: searchParams.get("status"),
      tableCode: searchParams.get("tableCode"),
      limit: Number(searchParams.get("limit") ?? 100)
    });
    return ok({ orders });
  } catch (error) {
    return handleRouteError(error);
  }
}
