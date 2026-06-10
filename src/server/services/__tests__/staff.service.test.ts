import { describe, expect, it } from "vitest";
import { DomainError } from "@/server/services/order.service";
import { acceptOrder, listStaffOrders, operationalAlertForOrder, rejectOrder, updateMenuItemAvailability } from "@/server/services/staff.service";

describe("staff service permission gates", () => {
  it("rejects kitchen actor when accepting orders", async () => {
    await expect(acceptOrder("order-1", { id: "kitchen-1", role: "KITCHEN" })).rejects.toBeInstanceOf(DomainError);
  });

  it("rejects kitchen actor when rejecting orders", async () => {
    await expect(rejectOrder("order-1", "Out of stock", { id: "kitchen-1", role: "KITCHEN" })).rejects.toMatchObject({
      code: "FORBIDDEN"
    });
  });

  it("rejects kitchen actor when toggling sold out state", async () => {
    await expect(updateMenuItemAvailability("item-1", { isSoldOut: true }, { id: "kitchen-1", role: "KITCHEN" })).rejects.toMatchObject({
      code: "FORBIDDEN"
    });
  });

  it("rejects invalid order status filters", async () => {
    await expect(listStaffOrders({ restaurantId: "restaurant-1", status: "READY,BOGUS" })).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      details: { invalid: ["BOGUS"] }
    });
  });
});

describe("operational order alerts", () => {
  const now = new Date("2026-06-02T12:00:00.000Z");

  it("flags orders waiting too long for staff acceptance", () => {
    const alert = operationalAlertForOrder({
      status: "SUBMITTED",
      submittedAt: "2026-06-02T11:45:00.000Z",
      now
    });

    expect(alert.needsAttention).toBe(true);
    expect(alert.messages.join(" ")).toContain("staff acceptance");
  });

  it("flags accepted and preparing orders that are stuck in kitchen flow", () => {
    expect(
      operationalAlertForOrder({
        status: "ACCEPTED",
        acceptedAt: "2026-06-02T11:50:00.000Z",
        now
      }).messages.join(" ")
    ).toContain("Kitchen has not started");

    expect(
      operationalAlertForOrder({
        status: "PREPARING",
        updatedAt: "2026-06-02T11:30:00.000Z",
        now
      }).messages.join(" ")
    ).toContain("Preparing for 30 min");
  });

  it("flags long open table sessions", () => {
    const alert = operationalAlertForOrder({
      status: "READY",
      updatedAt: "2026-06-02T11:40:00.000Z",
      tableSessionStatus: "OPEN",
      tableSessionOpenedAt: "2026-06-02T09:30:00.000Z",
      now
    });

    expect(alert.messages).toEqual(expect.arrayContaining(["Ready for service for 20 min", "Table session open for 150 min"]));
  });

  it("does not flag closed orders or closed table sessions as operational attention", () => {
    const alert = operationalAlertForOrder({
      status: "REJECTED",
      submittedAt: "2026-06-02T09:00:00.000Z",
      updatedAt: "2026-06-02T09:05:00.000Z",
      tableSessionStatus: "CLOSED",
      tableSessionOpenedAt: "2026-06-02T08:00:00.000Z",
      now
    });

    expect(alert.needsAttention).toBe(false);
    expect(alert.messages).toEqual([]);
  });
});
