import { describe, expect, it } from "vitest";
import {
  assertCanManageTargetUser,
  assertRestaurantUserRole,
  assertUserRoleMatchesScope
} from "@/server/services/admin-user-policy.service";

describe("admin user policy", () => {
  it("blocks restaurant managers from platform roles", () => {
    expect(() => assertRestaurantUserRole("ADMIN")).toThrow("Platform roles");
    expect(() => assertRestaurantUserRole("SUPER_ADMIN")).toThrow("Platform roles");
    expect(() => assertRestaurantUserRole("MANAGER")).not.toThrow();
  });

  it("blocks restaurant managers from managing platform users", () => {
    expect(() =>
      assertCanManageTargetUser(
        { id: "manager-1", role: "MANAGER", restaurantId: "restaurant-1" },
        { restaurantId: null, role: "ADMIN" }
      )
    ).toThrow("platform users");
  });

  it("allows platform actors to manage platform users only with platform roles", () => {
    expect(() =>
      assertCanManageTargetUser({ id: "admin-1", role: "ADMIN", restaurantId: null }, { restaurantId: null, role: "SUPER_ADMIN" })
    ).not.toThrow();
    expect(() => assertUserRoleMatchesScope({ restaurantId: null, role: "MANAGER" })).toThrow("Platform users");
  });

  it("blocks platform role assignment to restaurant-scoped users", () => {
    expect(() => assertUserRoleMatchesScope({ restaurantId: "restaurant-1", role: "ADMIN" })).toThrow("Platform roles");
  });
});
