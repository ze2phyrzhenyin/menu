import type { Actor } from "@/lib/permissions";

// TODO: replace with real auth/session lookup before production use.
export function getMockActor(role: Actor["role"] = "MANAGER"): Actor {
  return {
    id: "mock-actor",
    role,
    restaurantId: "demo-restaurant"
  };
}
