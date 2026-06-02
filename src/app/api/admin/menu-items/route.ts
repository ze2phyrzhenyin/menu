import { db } from "@/lib/db";
import { canManageMenu } from "@/lib/permissions";
import { requireRestaurantActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { menuItemInputSchema } from "@/server/schemas/menu.schema";
import { DomainError } from "@/server/services/order.service";
import { listAdminMenuItems } from "@/server/services/admin.service";
import { writeAuditLog } from "@/server/services/audit.service";
import { createMenuItemModifiers } from "@/server/services/menu-modifier-admin.service";

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "demo-bistro"
    });
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot list menu items");
    const items = await listAdminMenuItems({
      restaurantId
    });
    return ok({ items });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "demo-bistro"
    });
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot create menu items");
    const body = menuItemInputSchema.parse(await request.json());
    const item = await db.$transaction(async (tx) => {
      const created = await tx.menuItem.create({
        data: {
          restaurantId,
          categoryId: body.categoryId,
          sku: body.sku,
          basePriceCents: body.basePriceCents,
          taxRateId: body.taxRateId,
          sortOrder: body.sortOrder,
          isActive: body.isActive,
          isSoldOut: body.isSoldOut,
          isRecommended: body.isRecommended,
          isSignature: body.isSignature,
          isNew: body.isNew,
          isAlcohol: body.isAlcohol,
          spiceLevel: body.spiceLevel,
          translations: { create: body.translations },
          allergens: { create: body.allergenIds.map((allergenId) => ({ allergenId })) },
          tags: { create: body.tagIds.map((tagId) => ({ tagId })) },
          ...(body.imageUrl
            ? {
                images: {
                  create: {
                    url: body.imageUrl,
                    isPrimary: true,
                    sortOrder: 0
                  }
                }
              }
            : {})
        }
      });
      await createMenuItemModifiers(tx, {
        restaurantId,
        menuItemId: created.id,
        modifiers: body.modifiers
      });
      return tx.menuItem.findUniqueOrThrow({
        where: { id: created.id },
        include: {
          translations: true,
          allergens: true,
          tags: true,
          images: true,
          modifiers: { include: { modifier: { include: { options: { orderBy: { sortOrder: "asc" } } } } } }
        }
      });
    });
    await writeAuditLog({
      restaurantId,
      userId: actor.id,
      action: "menu_item.create",
      entityType: "MenuItem",
      entityId: item.id,
      metadata: { basePriceCents: item.basePriceCents, taxRateId: item.taxRateId }
    });
    return ok({ item }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
