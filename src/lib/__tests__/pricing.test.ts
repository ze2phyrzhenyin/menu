import { describe, expect, it } from "vitest";
import {
  addCents,
  assertValidCents,
  calculateLineTotal,
  calculateOrderTotals,
  calculateTaxAmountCents,
  multiplyCents
} from "@/lib/pricing";

describe("pricing", () => {
  it("adds integer cents", () => {
    expect(addCents([100, 250, 50])).toBe(400);
  });

  it("multiplies cents by quantity", () => {
    expect(multiplyCents(499, 3)).toBe(1497);
  });

  it("rejects non-integer money", () => {
    expect(() => assertValidCents(10.5)).toThrow("integer cents");
  });

  it("calculates 10 percent tax", () => {
    expect(calculateTaxAmountCents(1000, "0.1000")).toBe(100);
  });

  it("calculates 20 percent tax", () => {
    expect(calculateTaxAmountCents(1000, "0.2000")).toBe(200);
  });

  it("calculates 5.5 percent tax with explicit rounding", () => {
    expect(calculateTaxAmountCents(999, "0.0550")).toBe(55);
  });

  it("calculates line totals with modifiers", () => {
    expect(
      calculateLineTotal({
        unitPriceCents: 1000,
        modifierPriceDeltaCents: 150,
        quantity: 2,
        taxRate: "0.1000"
      })
    ).toMatchObject({
      subtotalCents: 2300,
      taxAmountCents: 230,
      totalPriceCents: 2530
    });
  });

  it("calculates order totals", () => {
    expect(
      calculateOrderTotals({
        lines: [
          { subtotalCents: 1000, taxAmountCents: 100, totalPriceCents: 1100 },
          { subtotalCents: 2000, taxAmountCents: 400, totalPriceCents: 2400 }
        ],
        discountCents: 200
      })
    ).toMatchObject({
      subtotalCents: 3000,
      taxTotalCents: 500,
      grandTotalCents: 3300
    });
  });
});
