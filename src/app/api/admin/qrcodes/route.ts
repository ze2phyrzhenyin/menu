import { canManageSettings } from "@/lib/permissions";
import { requireRestaurantActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { listQRCodes } from "@/server/services/qrcode.service";
import { DomainError } from "@/server/services/order.service";

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "demo-bistro"
    });
    if (!canManageSettings(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot list QR codes");
    return ok({ qrCodes: await listQRCodes(restaurantId) });
  } catch (error) {
    return handleRouteError(error);
  }
}
