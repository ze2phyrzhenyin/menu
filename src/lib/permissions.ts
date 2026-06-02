export type ActorRole = "OWNER" | "MANAGER" | "WAITER" | "KITCHEN" | "ADMIN" | "SUPER_ADMIN";

export interface Actor {
  id: string;
  role: ActorRole;
  restaurantId?: string | null;
}

const ALL_ACCESS = new Set<ActorRole>(["OWNER", "SUPER_ADMIN"]);

function hasRole(role: ActorRole, allowed: ActorRole[]): boolean {
  return ALL_ACCESS.has(role) || allowed.includes(role);
}

export function canManageMenu(role: ActorRole): boolean {
  return hasRole(role, ["MANAGER", "ADMIN"]);
}

export function canAcceptOrders(role: ActorRole): boolean {
  return hasRole(role, ["MANAGER", "WAITER", "ADMIN"]);
}

export function canRejectOrders(role: ActorRole): boolean {
  return hasRole(role, ["MANAGER", "WAITER", "ADMIN"]);
}

export function canUpdateKitchenStatus(role: ActorRole): boolean {
  return hasRole(role, ["MANAGER", "WAITER", "KITCHEN", "ADMIN"]);
}

export function canManageUsers(role: ActorRole): boolean {
  return hasRole(role, ["MANAGER", "ADMIN"]);
}

export function canManageSettings(role: ActorRole): boolean {
  return hasRole(role, ["MANAGER", "ADMIN"]);
}

export function canViewReports(role: ActorRole): boolean {
  return hasRole(role, ["MANAGER", "ADMIN"]);
}

export function canToggleSoldOut(role: ActorRole): boolean {
  return hasRole(role, ["MANAGER", "WAITER", "ADMIN"]);
}

export function requireRole(actorRole: ActorRole, allowed: ActorRole[]) {
  if (!hasRole(actorRole, allowed)) {
    throw new Error("Forbidden");
  }
}

export const mockActor: Actor = {
  id: "mock-actor",
  role: "MANAGER",
  restaurantId: "demo-restaurant"
};
