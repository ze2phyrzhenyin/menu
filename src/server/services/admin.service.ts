import { db } from "@/lib/db";
import { parseMoneyToCents } from "@/lib/validation";
import { resolveRestaurantId } from "@/server/services/restaurant.service";

export function eurosToCents(input: string | number) {
  return parseMoneyToCents(input);
}

export async function getAdminBootstrap(input: { restaurantId?: string | null; restaurantSlug?: string | null }) {
  const restaurantId = await resolveRestaurantId(input);
  const [restaurant, categories, taxRates, allergens, dietaryTags, tables] = await Promise.all([
    db.restaurant.findUnique({ where: { id: restaurantId } }),
    db.category.findMany({ where: { restaurantId }, include: { translations: true }, orderBy: { sortOrder: "asc" } }),
    db.taxRate.findMany({ where: { restaurantId, active: true }, orderBy: { name: "asc" } }),
    db.allergen.findMany({ orderBy: { code: "asc" } }),
    db.dietaryTag.findMany({ orderBy: { code: "asc" } }),
    db.diningTable.findMany({ where: { restaurantId }, orderBy: { code: "asc" } })
  ]);
  return { restaurant, categories, taxRates, allergens, dietaryTags, tables };
}

export async function listAdminMenuItems(input: { restaurantId?: string | null; restaurantSlug?: string | null }) {
  const restaurantId = await resolveRestaurantId(input);
  return db.menuItem.findMany({
    where: { restaurantId },
    include: {
      category: { include: { translations: true } },
      taxRate: true,
      translations: true,
      allergens: { include: { allergen: true } },
      tags: { include: { tag: true } },
      images: true,
      modifiers: {
        include: {
          modifier: {
            include: {
              options: { orderBy: { sortOrder: "asc" } }
            }
          }
        }
      },
      complianceReview: {
        include: {
          reviewedBy: {
            select: { id: true, name: true, email: true, role: true }
          }
        }
      }
    },
    orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }]
  });
}

export async function listAdminCategories(input: { restaurantId?: string | null; restaurantSlug?: string | null }) {
  const restaurantId = await resolveRestaurantId(input);
  return db.category.findMany({
    where: { restaurantId },
    include: { translations: true },
    orderBy: { sortOrder: "asc" }
  });
}

export async function listAdminTables(input: { restaurantId?: string | null; restaurantSlug?: string | null }) {
  const restaurantId = await resolveRestaurantId(input);
  return db.diningTable.findMany({ where: { restaurantId }, orderBy: { code: "asc" } });
}

export async function listAdminUsers(input: { restaurantId?: string | null; restaurantSlug?: string | null }) {
  const restaurantId = await resolveRestaurantId(input);
  return db.user.findMany({
    where: { OR: [{ restaurantId }, { restaurantId: null }] },
    select: { id: true, email: true, name: true, role: true, isActive: true, createdAt: true },
    orderBy: { createdAt: "asc" }
  });
}
