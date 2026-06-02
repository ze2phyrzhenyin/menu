import { db } from "@/lib/db";
import { canAcceptOrders } from "@/lib/permissions";
import { assertActorCanAccessRestaurant, requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { updateOrderStatusSchema } from "@/server/schemas/order.schema";
import { markOrderPreparing, markOrderReady } from "@/server/services/kitchen.service";
import { DomainError, updateOrderStatus } from "@/server/services/order.service";
import { markOrderServed } from "@/server/services/staff.service";

export async function PATCH(request: Request, { params }: { params: { orderId: string } }) {
  try {
    const body = updateOrderStatusSchema.parse(await request.json());
    const actor = await requireAuthActor(request);
    if (body.status === "PREPARING") {
      return ok(await markOrderPreparing(params.orderId, actor));
    }
    if (body.status === "READY") {
      return ok(await markOrderReady(params.orderId, actor));
    }
    if (body.status === "SERVED") {
      return ok(await markOrderServed(params.orderId, actor));
    }
    if (!canAcceptOrders(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot update order status");
    const order = await db.order.findUnique({ where: { id: params.orderId }, select: { restaurantId: true } });
    if (!order) throw new DomainError("NOT_FOUND", "Order not found");
    assertActorCanAccessRestaurant(actor, order.restaurantId);
    return ok(await updateOrderStatus(params.orderId, body.status, actor, body.reason));
  } catch (error) {
    return handleRouteError(error);
  }
}
