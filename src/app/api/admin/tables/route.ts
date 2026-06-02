import { z } from "zod";
import { db } from "@/lib/db";
import { canManageSettings } from "@/lib/permissions";
import { requireRestaurantActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { tableCodeSchema } from "@/lib/validation";
import { DomainError } from "@/server/services/order.service";
import { listAdminTables } from "@/server/services/admin.service";
import { writeAuditLog } from "@/server/services/audit.service";

const tableInputSchema = z.object({
  code: tableCodeSchema,
  label: z.string().min(1).max(120),
  zone: z.string().max(80).optional(),
  seats: z.number().int().min(1).max(30).optional()
});

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "demo-bistro"
    });
    if (!canManageSettings(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot list tables");
    const tables = await listAdminTables({
      restaurantId
    });
    return ok({ tables });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "demo-bistro"
    });
    if (!canManageSettings(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot create tables");
    const body = tableInputSchema.parse(await request.json());
    const table = await db.diningTable.create({ data: { restaurantId, ...body } });
    await writeAuditLog({
      restaurantId,
      userId: actor.id,
      action: "table.create",
      entityType: "DiningTable",
      entityId: table.id,
      metadata: { code: table.code, label: table.label }
    });
    return ok({ table }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
