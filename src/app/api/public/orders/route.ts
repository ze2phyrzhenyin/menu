import { handleRouteError, ok } from "@/server/http";
import { createOrderSchema } from "@/server/schemas/order.schema";
import { createOrder } from "@/server/services/order.service";

export async function POST(request: Request) {
  try {
    const body = createOrderSchema.parse(await request.json());
    return ok(await createOrder(body), { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
