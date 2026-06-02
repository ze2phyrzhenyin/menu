import { requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { availabilityUpdateSchema } from "@/server/schemas/menu.schema";
import { updateMenuItemAvailability } from "@/server/services/staff.service";

export async function PATCH(request: Request, { params }: { params: { itemId: string } }) {
  try {
    const body = availabilityUpdateSchema.parse(await request.json());
    const item = await updateMenuItemAvailability(params.itemId, body, await requireAuthActor(request));
    return ok({ item });
  } catch (error) {
    return handleRouteError(error);
  }
}
