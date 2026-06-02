import { canManageUsers } from "@/lib/permissions";
import { requireRestaurantActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { invitationCreateSchema } from "@/server/schemas/auth.schema";
import { createUserInvitation, listUserInvitations } from "@/server/services/invitation.service";
import { DomainError } from "@/server/services/order.service";

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "demo-bistro"
    });
    if (!canManageUsers(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot list invitations");
    return ok({ invitations: await listUserInvitations({ restaurantId }) });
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
    if (!canManageUsers(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot create invitations");
    const body = invitationCreateSchema.parse(await request.json());
    const { invitation } = await createUserInvitation({
      restaurantId,
      email: body.email,
      name: body.name,
      role: body.role,
      invitedByUserId: actor.id
    });
    return ok({
      invitation: {
        id: invitation.id,
        email: invitation.email,
        name: invitation.name,
        role: invitation.role,
        expiresAt: invitation.expiresAt
      }
    }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
