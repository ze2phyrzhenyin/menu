import { z } from "zod";
import { ORDER_ITEM_STATUSES, ORDER_STATUSES } from "@/lib/constants";
import { localeSchema, noteSchema, restaurantSlugSchema, tableCodeSchema } from "@/lib/validation";

export const orderItemModifierSchema = z.object({
  modifierOptionId: z.string().min(1)
});

export const cartItemSchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(20),
  customerNote: noteSchema,
  modifiers: z.array(z.string().min(1)).default([])
});

export const createOrderSchema = z.object({
  restaurantSlug: restaurantSlugSchema,
  tableCode: tableCodeSchema,
  sessionToken: z.string().min(16).max(256),
  clientRequestId: z.string().trim().min(8).max(120).regex(/^[A-Za-z0-9_.:-]+$/).optional(),
  locale: localeSchema.default("fr"),
  customerNote: noteSchema,
  items: z.array(cartItemSchema).min(1).max(50)
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  reason: z.string().max(500).optional()
});

export const rejectOrderSchema = z.object({
  reason: z.string().min(1).max(500)
});

export const updateOrderItemStatusSchema = z.object({
  status: z.enum(ORDER_ITEM_STATUSES),
  reason: z.string().max(500).optional()
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
