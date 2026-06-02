import { db } from "@/lib/db";
import { canAcceptOrders } from "@/lib/permissions";
import { assertActorCanAccessRestaurant, requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { closeTableSessionSchema } from "@/server/schemas/table-session.schema";
import { DomainError } from "@/server/services/order.service";
import { closeTableSession } from "@/server/services/table-session.service";

export async function POST(request: Request, { params }: { params: { sessionId: string } }) {
  try {
    const body = closeTableSessionSchema.parse(await request.json().catch(() => ({})));
    const actor = await requireAuthActor(request);
    if (!canAcceptOrders(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot close table sessions");
    const session = await db.tableSession.findUnique({ where: { id: params.sessionId }, select: { restaurantId: true } });
    if (!session) throw new DomainError("NOT_FOUND", "Table session not found");
    assertActorCanAccessRestaurant(actor, session.restaurantId);
    return ok(await closeTableSession(params.sessionId, body.staffId ?? actor.id));
  } catch (error) {
    return handleRouteError(error);
  }
}
