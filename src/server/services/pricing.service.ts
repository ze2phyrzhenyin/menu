import {
  calculateLineTotal,
  calculateOrderTotals as calculateOrderTotalsLib,
  normalizeTaxRateString,
  type LineTotal
} from "@/lib/pricing";

export interface PriceableMenuItem {
  basePriceCents: number;
  taxRate: { rate: string | { toString(): string } };
  translations?: Array<{ locale: string; name: string }>;
}

export interface PriceableModifier {
  name: string;
  priceDeltaCents: number;
}

export function calculateItemPriceSnapshot(
  menuItem: PriceableMenuItem,
  modifiers: PriceableModifier[] = [],
  quantity = 1
): LineTotal {
  const modifierPriceDeltaCents = modifiers.reduce((sum, modifier) => sum + modifier.priceDeltaCents, 0);
  return calculateLineTotal({
    unitPriceCents: menuItem.basePriceCents,
    modifierPriceDeltaCents,
    quantity,
    taxRate: menuItem.taxRate.rate
  });
}

export function calculateTaxForOrderItem(subtotalCents: number, taxRate: string | { toString(): string }): number {
  return calculateLineTotal({ unitPriceCents: subtotalCents, quantity: 1, taxRate }).taxAmountCents;
}

export function calculateOrderTotals(lines: Array<Pick<LineTotal, "subtotalCents" | "taxAmountCents" | "totalPriceCents">>) {
  return calculateOrderTotalsLib({ lines });
}

export function snapshotTaxRate(taxRate: string | { toString(): string }): string {
  return normalizeTaxRateString(taxRate);
}
