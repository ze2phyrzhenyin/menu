import { z } from "zod";
import { db } from "@/lib/db";
import { canManageSettings } from "@/lib/permissions";
import { assertActorCanAccessRestaurant, requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { tableCodeSchema } from "@/lib/validation";
import { DomainError } from "@/server/services/order.service";
import { writeAuditLog } from "@/server/services/audit.service";

const tableUpdateSchema = z.object({
  code: tableCodeSchema.optional(),
  label: z.string().min(1).max(120).optional(),
  zone: z.string().max(80).optional(),
  seats: z.number().int().min(1).max(30).optional(),
  isActive: z.boolean().optional()
});

export async function PATCH(request: Request, { params }: { params: { tableId: string } }) {
  try {
    const actor = await requireAuthActor(request);
    if (!canManageSettings(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot update tables");
    const existing = await db.diningTable.findUnique({ where: { id: params.tableId } });
    if (!existing) throw new DomainError("NOT_FOUND", "Table not found");
    assertActorCanAccessRestaurant(actor, existing.restaurantId);
    const body = tableUpdateSchema.parse(await request.json());
    const table = await db.diningTable.update({
      where: { id: params.tableId },
      data: body
    });
    await writeAuditLog({
      restaurantId: existing.restaurantId,
      userId: actor.id,
      action: "table.update",
      entityType: "DiningTable",
      entityId: table.id,
      metadata: {
        changedFields: Object.keys(body),
        before: {
          code: existing.code,
          label: existing.label,
          zone: existing.zone,
          seats: existing.seats,
          isActive: existing.isActive
        },
        after: {
          code: table.code,
          label: table.label,
          zone: table.zone,
          seats: table.seats,
          isActive: table.isActive
        }
      }
    });
    return ok({ table });
  } catch (error) {
    return handleRouteError(error);
  }
}
