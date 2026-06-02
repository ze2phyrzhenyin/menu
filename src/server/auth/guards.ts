import type { Actor, ActorRole } from "@/lib/permissions";
import { getAuthActor } from "@/server/auth/session";
import { DomainError } from "@/server/services/order.service";
import { resolveRestaurantId } from "@/server/services/restaurant.service";

const PLATFORM_ROLES = new Set<ActorRole>(["ADMIN", "SUPER_ADMIN"]);

export async function requireAuthActor(request: Request) {
  const actor = await getAuthActor(request);
  if (!actor) {
    throw new DomainError("AUTHENTICATION_REQUIRED", "Authentication required");
  }
  return actor;
}

export function assertActorCanAccessRestaurant(actor: Actor, restaurantId: string) {
  if (actor.restaurantId === restaurantId) return;
  if (!actor.restaurantId && PLATFORM_ROLES.has(actor.role)) return;
  throw new DomainError("FORBIDDEN", "Actor cannot access this restaurant");
}

export async function requireRestaurantActor(
  request: Request,
  input: { restaurantId?: string | null; restaurantSlug?: string | null }
) {
  const actor = await requireAuthActor(request);
  const restaurantId = await resolveRestaurantId(input);
  assertActorCanAccessRestaurant(actor, restaurantId);
  return { actor, restaurantId };
}
