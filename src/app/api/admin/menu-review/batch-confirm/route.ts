import { z } from "zod";
import { canManageMenu } from "@/lib/permissions";
import { assertActorCanAccessRestaurant, requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { DomainError } from "@/server/services/order.service";
import { resolveRestaurantId } from "@/server/services/restaurant.service";
import { batchConfirmSafeMenuComplianceReviews } from "@/server/services/menu-compliance-review.service";

const batchConfirmSchema = z.object({
  notes: z.string().max(500).optional()
});

export async function POST(request: Request) {
  try {
    const actor = await requireAuthActor(request);
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot batch confirm menu compliance review");

    const url = new URL(request.url);
    const restaurantSlug = url.searchParams.get("restaurantSlug");
    const restaurantId = await resolveRestaurantId({ restaurantSlug });
    assertActorCanAccessRestaurant(actor, restaurantId);

    const body = batchConfirmSchema.parse(await request.json().catch(() => ({})));
    const result = await batchConfirmSafeMenuComplianceReviews({
      restaurantId,
      reviewedByUserId: actor.id,
      notes: body.notes
    });

    return ok({ result });
  } catch (error) {
    return handleRouteError(error);
  }
}
