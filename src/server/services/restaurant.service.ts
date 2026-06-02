import { db } from "@/lib/db";
import { DomainError } from "@/server/services/order.service";

export async function resolveRestaurantId(input: { restaurantId?: string | null; restaurantSlug?: string | null }) {
  if (input.restaurantId) return input.restaurantId;
  if (!input.restaurantSlug) {
    throw new DomainError("VALIDATION_ERROR", "restaurantId or restaurantSlug is required");
  }
  const restaurant = await db.restaurant.findUnique({
    where: { slug: input.restaurantSlug },
    select: { id: true, isActive: true }
  });
  if (!restaurant || !restaurant.isActive) {
    throw new DomainError("NOT_FOUND", "Restaurant not found");
  }
  return restaurant.id;
}

export async function getRestaurantBySlug(slug: string) {
  return db.restaurant.findUnique({ where: { slug } });
}
