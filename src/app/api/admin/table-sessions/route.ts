import { z } from "zod";
import { canManageSettings } from "@/lib/permissions";
import { requireRestaurantActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { findTableSessionScope } from "@/server/repositories/table-session.repository";
import { writeAuditLog } from "@/server/services/audit.service";
import { DomainError } from "@/server/services/order.service";
import { closeTableSession, listOpenTableSessionsForAdmin } from "@/server/services/table-session.service";

const closeAdminTableSessionSchema = z.object({
  sessionId: z.string().min(1),
  reason: z.string().trim().min(1).max(500),
  allowActiveOrders: z.boolean().default(false)
});

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "au-gascon"
    });
    if (!canManageSettings(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot manage table sessions");
    return ok({ sessions: await listOpenTableSessionsForAdmin(restaurantId) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "au-gascon"
    });
    if (!canManageSettings(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot manage table sessions");
    const body = closeAdminTableSessionSchema.parse(await request.json());
    const session = await findTableSessionScope(body.sessionId);
    if (!session) throw new DomainError("NOT_FOUND", "Table session not found");
    if (session.restaurantId !== restaurantId) throw new DomainError("FORBIDDEN", "Table session belongs to another restaurant");
    const closed = await closeTableSession(body.sessionId, actor.id, { allowActiveOrders: body.allowActiveOrders });
    await writeAuditLog({
      restaurantId,
      userId: actor.id,
      action: "table_session.close",
      entityType: "TableSession",
      entityId: body.sessionId,
      metadata: {
        reason: body.reason,
        allowActiveOrders: body.allowActiveOrders,
        previousStatus: session.status,
        source: "admin_table_session_center"
      }
    });
    return ok({ session: closed });
  } catch (error) {
    return handleRouteError(error);
  }
}
