import { describe, expect, it } from "vitest";
import { calculateItemPriceSnapshot, calculateOrderTotals } from "@/server/services/pricing.service";

describe("pricing service", () => {
  it("calculates item price with modifier delta", () => {
    expect(
      calculateItemPriceSnapshot(
        {
          basePriceCents: 1000,
          taxRate: { rate: "0.2000" }
        },
        [{ name: "Large", priceDeltaCents: 250 }],
        2
      )
    ).toMatchObject({
      subtotalCents: 2500,
      taxAmountCents: 500,
      totalPriceCents: 3000
    });
  });

  it("calculates multi-line order totals", () => {
    expect(
      calculateOrderTotals([
        { subtotalCents: 1000, taxAmountCents: 100, totalPriceCents: 1100 },
        { subtotalCents: 2500, taxAmountCents: 500, totalPriceCents: 3000 }
      ])
    ).toMatchObject({
      subtotalCents: 3500,
      taxTotalCents: 600,
      grandTotalCents: 4100
    });
  });
});
