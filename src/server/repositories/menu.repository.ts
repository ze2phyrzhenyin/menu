import { db } from "@/lib/db";

export async function findPublicMenuByRestaurantSlug(restaurantSlug: string) {
  return db.restaurant.findUnique({
    where: { slug: restaurantSlug },
    include: {
      categories: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        include: {
          translations: true,
          items: {
            where: { isActive: true },
            orderBy: { sortOrder: "asc" },
            include: {
              taxRate: true,
              translations: true,
              images: { orderBy: { sortOrder: "asc" } },
              allergens: { include: { allergen: true } },
              tags: { include: { tag: true } },
              modifiers: {
                include: {
                  modifier: {
                    include: { options: { orderBy: { sortOrder: "asc" } } }
                  }
                }
              }
            }
          }
        }
      }
    }
  });
}

export async function findMenuItemForOrderValidation(menuItemId: string) {
  return db.menuItem.findUnique({
    where: { id: menuItemId },
    include: {
      restaurant: true,
      taxRate: true,
      translations: true,
      modifiers: {
        include: {
          modifier: {
            include: { options: true }
          }
        }
      }
    }
  });
}

export async function findMenuItemDetail(itemId: string) {
  return db.menuItem.findUnique({
    where: { id: itemId },
    include: {
      taxRate: true,
      translations: true,
      images: { orderBy: { sortOrder: "asc" } },
      allergens: { include: { allergen: true } },
      tags: { include: { tag: true } },
      modifiers: { include: { modifier: { include: { options: { orderBy: { sortOrder: "asc" } } } } } }
    }
  });
}

export async function listRecommendedItems(restaurantId: string) {
  return db.menuItem.findMany({
    where: {
      restaurantId,
      isActive: true,
      OR: [{ isRecommended: true }, { isSignature: true }]
    },
    orderBy: [{ recommendationWeight: "desc" }, { sortOrder: "asc" }],
    include: {
      taxRate: true,
      translations: true,
      images: { where: { isPrimary: true }, take: 1 },
      allergens: { include: { allergen: true } },
      tags: { include: { tag: true } },
      modifiers: {
        include: {
          modifier: {
            include: { options: { orderBy: { sortOrder: "asc" } } }
          }
        }
      }
    }
  });
}

export const findMenuByRestaurantSlug = findPublicMenuByRestaurantSlug;
