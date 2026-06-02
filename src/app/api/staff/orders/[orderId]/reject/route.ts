import { requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { rejectOrderSchema } from "@/server/schemas/order.schema";
import { rejectOrder } from "@/server/services/staff.service";

export async function PATCH(request: Request, { params }: { params: { orderId: string } }) {
  try {
    const body = rejectOrderSchema.parse(await request.json());
    return ok(await rejectOrder(params.orderId, body.reason, await requireAuthActor(request)));
  } catch (error) {
    return handleRouteError(error);
  }
}
