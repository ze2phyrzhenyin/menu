import { db } from "@/lib/db";
import { handleRouteError, ok, fail } from "@/server/http";
import type { PublicRestaurantDTO } from "@/types/public-menu";

export async function GET(_request: Request, { params }: { params: { slug: string } }) {
  try {
    const restaurant = await db.restaurant.findUnique({
      where: { slug: params.slug },
      select: {
        id: true,
        slug: true,
        name: true,
        defaultLocale: true,
        supportedLocales: true,
        currency: true,
        timezone: true,
        isActive: true
      }
    });
    if (!restaurant || !restaurant.isActive) {
      return fail("NOT_FOUND", "Restaurant not found", undefined, 404);
    }
    const dto: PublicRestaurantDTO = {
      id: restaurant.id,
      slug: restaurant.slug,
      name: restaurant.name,
      defaultLocale: restaurant.defaultLocale,
      supportedLocales: restaurant.supportedLocales,
      currency: restaurant.currency,
      timezone: restaurant.timezone
    };
    return ok(dto);
  } catch (error) {
    return handleRouteError(error);
  }
}
