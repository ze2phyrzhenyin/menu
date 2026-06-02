import { z } from "zod";
import { canManageMenu } from "@/lib/permissions";
import { requireRestaurantActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import {
  createMenuPublication,
  getCurrentMenuPublicationStatus,
  listMenuPublications
} from "@/server/services/menu-publication.service";
import { DomainError } from "@/server/services/order.service";

const publicationInputSchema = z.object({
  notes: z.string().trim().max(1000).optional()
});

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "demo-bistro"
    });
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot view menu publications");
    const [publications, status] = await Promise.all([
      listMenuPublications({ restaurantId }),
      getCurrentMenuPublicationStatus({ restaurantId })
    ]);
    return ok({ publications, status });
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
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot create menu publications");
    const body = publicationInputSchema.parse(await request.json().catch(() => ({})));
    return ok({
      publication: await createMenuPublication({
        restaurantId,
        publishedByUserId: actor.id,
        notes: body.notes
      })
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
