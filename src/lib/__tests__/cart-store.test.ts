import { describe, expect, it } from "vitest";
import {
  addCartItem,
  buildCartLineId,
  buildCartStorageKey,
  calculateCartTotals,
  removeCartItem,
  updateCartItemQuantity
} from "@/lib/cart-store";
import type { CartItem } from "@/types/cart";

const item = {
  id: "item-1",
  name: "Soup",
  priceCents: 1000,
  currency: "EUR",
  taxRate: "0.1000",
  isSoldOut: false
};

describe("cart store", () => {
  it("adds an item", () => {
    expect(addCartItem([], item)).toHaveLength(1);
  });

  it("removes an item", () => {
    expect(removeCartItem(addCartItem([], item), "item-1")).toHaveLength(0);
  });

  it("updates quantity", () => {
    expect(updateCartItemQuantity(addCartItem([], item), "item-1", 3)[0].quantity).toBe(3);
  });

  it("rejects sold out items", () => {
    expect(() => addCartItem([], { ...item, isSoldOut: true })).toThrow("SOLD_OUT");
  });

  it("calculates totals in cents", () => {
    const items: CartItem[] = updateCartItemQuantity(addCartItem([], item), "item-1", 2);
    expect(calculateCartTotals(items)).toMatchObject({
      subtotalCents: 2000,
      taxEstimateCents: 200,
      grandTotalCents: 2200
    });
  });

  it("includes modifier price deltas in totals", () => {
    const items = addCartItem([], item, [{ modifierOptionId: "starter-premium", name: "Entrée au choix: Foie gras", priceDeltaCents: 250 }]);
    expect(calculateCartTotals(items)).toMatchObject({
      subtotalCents: 1250,
      taxEstimateCents: 125,
      grandTotalCents: 1375
    });
  });

  it("uses restaurant, table, and session in storage key", () => {
    expect(buildCartStorageKey("demo-bistro", "T01", "session-token")).toBe("smart-menu-cart:demo-bistro:T01:session-token");
  });

  it("keeps combo choices as separate cart lines", () => {
    const starterA = { modifierOptionId: "starter-a", name: "Entrée au choix: Salade", priceDeltaCents: 0 };
    const starterB = { modifierOptionId: "starter-b", name: "Entrée au choix: Rillettes", priceDeltaCents: 0 };
    const withFirstChoice = addCartItem([], item, [starterA]);
    const withSecondChoice = addCartItem(withFirstChoice, item, [starterB]);

    expect(withSecondChoice).toHaveLength(2);
    expect(withSecondChoice.map((line) => line.cartLineId)).toEqual([
      buildCartLineId(item.id, [starterA]),
      buildCartLineId(item.id, [starterB])
    ]);
  });
});
