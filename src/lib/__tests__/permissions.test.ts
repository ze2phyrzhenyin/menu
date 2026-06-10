import { describe, expect, it } from "vitest";
import {
  canAcceptOrders,
  canRejectOrders,
  canManageMenu,
  canManageSettings,
  canManageUsers,
  canToggleSoldOut,
  canUpdateKitchenStatus,
  canViewReports
} from "@/lib/permissions";

describe("permissions", () => {
  it("allows owner to do everything", () => {
    expect(canManageMenu("OWNER")).toBe(true);
    expect(canAcceptOrders("OWNER")).toBe(true);
    expect(canRejectOrders("OWNER")).toBe(true);
    expect(canToggleSoldOut("OWNER")).toBe(true);
    expect(canUpdateKitchenStatus("OWNER")).toBe(true);
    expect(canManageUsers("OWNER")).toBe(true);
    expect(canManageSettings("OWNER")).toBe(true);
    expect(canViewReports("OWNER")).toBe(true);
  });

  it("allows manager to manage menu", () => {
    expect(canManageMenu("MANAGER")).toBe(true);
  });

  it("allows waiter to accept orders", () => {
    expect(canAcceptOrders("WAITER")).toBe(true);
    expect(canRejectOrders("WAITER")).toBe(true);
    expect(canToggleSoldOut("WAITER")).toBe(true);
  });

  it("allows kitchen to update kitchen status", () => {
    expect(canUpdateKitchenStatus("KITCHEN")).toBe(true);
    expect(canUpdateKitchenStatus("WAITER")).toBe(false);
  });

  it("does not allow kitchen to manage menu", () => {
    expect(canManageMenu("KITCHEN")).toBe(false);
  });

  it("does not allow waiter to manage users", () => {
    expect(canManageUsers("WAITER")).toBe(false);
  });

  it("does not allow kitchen to toggle sold out or reject orders", () => {
    expect(canToggleSoldOut("KITCHEN")).toBe(false);
    expect(canRejectOrders("KITCHEN")).toBe(false);
  });
});
