import { requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { acceptOrder } from "@/server/services/staff.service";

export async function PATCH(request: Request, { params }: { params: { orderId: string } }) {
  try {
    return ok(await acceptOrder(params.orderId, await requireAuthActor(request)));
  } catch (error) {
    return handleRouteError(error);
  }
}
