import { requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { updateOrderItemStatusSchema } from "@/server/schemas/order.schema";
import { updateKitchenItemStatus } from "@/server/services/kitchen.service";

export async function PATCH(request: Request, { params }: { params: { orderItemId: string } }) {
  try {
    const body = updateOrderItemStatusSchema.parse(await request.json());
    const actor = await requireAuthActor(request);
    return ok(await updateKitchenItemStatus(params.orderItemId, body.status, actor));
  } catch (error) {
    return handleRouteError(error);
  }
}
