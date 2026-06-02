import { handleRouteError, ok } from "@/server/http";
import { getOrderByCode } from "@/server/services/order.service";

export async function GET(_request: Request, { params }: { params: { orderCode: string } }) {
  try {
    return ok(await getOrderByCode(params.orderCode));
  } catch (error) {
    return handleRouteError(error);
  }
}
