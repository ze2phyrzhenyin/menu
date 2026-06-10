import { describe, expect, it } from "vitest";
import { eurosToCents, listAdminOrders } from "@/server/services/admin.service";

describe("admin service helpers", () => {
  it("converts euro form input to integer cents", () => {
    expect(eurosToCents("12.50")).toBe(1250);
    expect(eurosToCents("8,90")).toBe(890);
  });

  it("rejects malformed price input", () => {
    expect(() => eurosToCents("12.345")).toThrow();
  });

  it("rejects invalid admin order status filters before querying", async () => {
    await expect(listAdminOrders({ restaurantId: "restaurant-1", status: "READY,BOGUS" })).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      details: { invalid: ["BOGUS"] }
    });
  });
});
