import { calculateTaxAmountCents, normalizeTaxRateString, type TaxRateInput } from "@/lib/pricing";

export function normalizeTaxRate(rate: TaxRateInput): string {
  return normalizeTaxRateString(rate);
}

export function getTaxRateDisplay(rate: TaxRateInput): string {
  const normalized = normalizeTaxRate(rate);
  const percentage = Number(normalized) * 100;
  return `${percentage % 1 === 0 ? percentage.toFixed(0) : percentage.toFixed(1)}%`;
}

export function calculateTaxFromGrossCents(grossCents: number, rate: TaxRateInput): number {
  return calculateTaxAmountCents(grossCents, rate, "gross");
}

export function calculateTaxFromNetCents(netCents: number, rate: TaxRateInput): number {
  return calculateTaxAmountCents(netCents, rate, "net");
}

export const taxAmountCents = calculateTaxFromNetCents;
