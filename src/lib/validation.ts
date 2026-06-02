import { z } from "zod";

export const localeSchema = z.enum(["fr", "en", "zh"]);
export const restaurantSlugSchema = z.string().min(1).max(80).regex(/^[a-z0-9-]+$/);
export const tableCodeSchema = z.string().min(1).max(40).regex(/^[A-Za-z0-9-]+$/);
export const centsSchema = z.number().int().min(0).max(10_000_000);
export const noteSchema = z.string().max(500).optional();

export function parseMoneyToCents(input: string | number): number {
  if (typeof input === "number") {
    if (!Number.isFinite(input)) throw new Error("Invalid money amount");
    return Math.round(input * 100);
  }
  const normalized = input.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    throw new Error("Money amount must use up to two decimals");
  }
  const [euros, cents = ""] = normalized.split(".");
  return Number(euros) * 100 + Number(`${cents}00`.slice(0, 2));
}

export const orderSubmissionSchema = z.object({
  restaurantSlug: restaurantSlugSchema,
  tableCode: tableCodeSchema,
  tableSessionToken: z.string().min(16).max(256),
  locale: localeSchema.default("fr"),
  customerNote: noteSchema,
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1),
        quantity: z.number().int().min(1).max(20),
        customerNote: noteSchema,
        modifierOptionIds: z.array(z.string().min(1)).default([])
      })
    )
    .min(1)
    .max(50)
});
