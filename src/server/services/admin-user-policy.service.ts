import type { Actor, ActorRole } from "@/lib/permissions";
import { assertActorCanAccessRestaurant } from "@/server/auth/guards";
import { DomainError } from "@/server/services/order.service";

const PLATFORM_ROLES = new Set<ActorRole>(["ADMIN", "SUPER_ADMIN"]);

export function isPlatformUserRole(role: ActorRole | string | null | undefined) {
  return role === "ADMIN" || role === "SUPER_ADMIN";
}

export function isPlatformActor(actor: Actor) {
  return !actor.restaurantId && PLATFORM_ROLES.has(actor.role);
}

export function assertRestaurantUserRole(role: ActorRole | string | null | undefined) {
  if (isPlatformUserRole(role)) {
    throw new DomainError("FORBIDDEN", "Platform roles cannot be assigned from restaurant user management");
  }
}

export function assertUserRoleMatchesScope(input: { restaurantId: string | null; role?: ActorRole | string | null }) {
  if (!input.role) return;
  if (input.restaurantId) {
    assertRestaurantUserRole(input.role);
    return;
  }
  if (!isPlatformUserRole(input.role)) {
    throw new DomainError("FORBIDDEN", "Platform users must keep a platform role");
  }
}

export function assertCanManageTargetUser(
  actor: Actor,
  target: { restaurantId: string | null; role: ActorRole | string }
) {
  if (target.restaurantId) {
    assertActorCanAccessRestaurant(actor, target.restaurantId);
    return;
  }
  if (!isPlatformActor(actor)) {
    throw new DomainError("FORBIDDEN", "Actor cannot manage platform users");
  }
}
