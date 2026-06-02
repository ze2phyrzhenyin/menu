export type TaxRateInput = number | string | { toString(): string };

export interface LineTotalInput {
  unitPriceCents: number;
  quantity: number;
  taxRate: TaxRateInput;
  modifierPriceDeltaCents?: number;
}

export interface LineTotal {
  unitPriceCents: number;
  modifierPriceDeltaCents: number;
  quantity: number;
  subtotalCents: number;
  taxRate: string;
  taxAmountCents: number;
  totalPriceCents: number;
}

export interface OrderTotalsInput {
  lines: Array<Pick<LineTotal, "subtotalCents" | "taxAmountCents" | "totalPriceCents">>;
  serviceFeeCents?: number;
  discountCents?: number;
}

export function assertValidCents(value: number, label = "amount"): number {
  if (!Number.isInteger(value) || !Number.isFinite(value)) {
    throw new Error(`${label} must be stored as integer cents`);
  }
  if (value < 0) {
    throw new Error(`${label} cannot be negative`);
  }
  return value;
}

export function addCents(values: number[]): number {
  return values.reduce((sum, value) => sum + assertValidCents(value), 0);
}

export function multiplyCents(unitPriceCents: number, quantity: number): number {
  assertValidCents(unitPriceCents, "unitPriceCents");
  if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 99) {
    throw new Error("quantity must be an integer between 1 and 99");
  }
  return unitPriceCents * quantity;
}

export function taxRateToBasisPoints(taxRate: TaxRateInput): number {
  const raw = typeof taxRate === "number" ? String(taxRate) : taxRate.toString();
  const normalized = raw.trim();
  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    throw new Error("taxRate must be a decimal rate such as 0.1000");
  }
  const [whole, decimals = ""] = normalized.split(".");
  const padded = `${decimals}000000`.slice(0, 6);
  const millionths = Number(whole) * 1_000_000 + Number(padded);
  return Math.round(millionths / 100);
}

export function normalizeTaxRateString(taxRate: TaxRateInput): string {
  const basisPoints = taxRateToBasisPoints(taxRate);
  return (basisPoints / 10_000).toFixed(4);
}

export function calculateTaxAmountCents(netOrGrossCents: number, taxRate: TaxRateInput, mode: "net" | "gross" = "net"): number {
  assertValidCents(netOrGrossCents, "netOrGrossCents");
  const basisPoints = taxRateToBasisPoints(taxRate);
  if (mode === "gross") {
    return Math.round((netOrGrossCents * basisPoints) / (10_000 + basisPoints));
  }
  return Math.round((netOrGrossCents * basisPoints) / 10_000);
}

export function calculateLineTotal(input: LineTotalInput): LineTotal {
  const modifierPriceDeltaCents = input.modifierPriceDeltaCents ?? 0;
  assertValidCents(modifierPriceDeltaCents, "modifierPriceDeltaCents");
  const unitWithModifiers = assertValidCents(input.unitPriceCents, "unitPriceCents") + modifierPriceDeltaCents;
  const subtotalCents = multiplyCents(unitWithModifiers, input.quantity);
  const taxAmountCents = calculateTaxAmountCents(subtotalCents, input.taxRate, "net");
  return {
    unitPriceCents: input.unitPriceCents,
    modifierPriceDeltaCents,
    quantity: input.quantity,
    subtotalCents,
    taxRate: normalizeTaxRateString(input.taxRate),
    taxAmountCents,
    totalPriceCents: subtotalCents + taxAmountCents
  };
}

export function calculateOrderTotals(input: OrderTotalsInput) {
  const subtotalCents = addCents(input.lines.map((line) => line.subtotalCents));
  const taxTotalCents = addCents(input.lines.map((line) => line.taxAmountCents));
  const lineTotalCents = addCents(input.lines.map((line) => line.totalPriceCents));
  const serviceFeeCents = assertValidCents(input.serviceFeeCents ?? 0, "serviceFeeCents");
  const discountCents = assertValidCents(input.discountCents ?? 0, "discountCents");
  const grandTotalCents = Math.max(0, lineTotalCents + serviceFeeCents - discountCents);
  return {
    subtotalCents,
    taxTotalCents,
    serviceFeeCents,
    discountCents,
    grandTotalCents
  };
}

export const assertCents = assertValidCents;
export const lineSubtotalCents = multiplyCents;
