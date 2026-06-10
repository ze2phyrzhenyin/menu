import { z } from "zod";
import { restaurantSlugSchema, tableCodeSchema } from "@/lib/validation";

export const createTableSessionSchema = z.object({
  restaurantSlug: restaurantSlugSchema,
  tableCode: tableCodeSchema
});

export const closeTableSessionSchema = z.object({
  reason: z.string().max(500).optional()
});
