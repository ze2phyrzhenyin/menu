import { db } from "@/lib/db";
import { canManageMenu } from "@/lib/permissions";
import { assertActorCanAccessRestaurant, requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { menuItemInputSchema } from "@/server/schemas/menu.schema";
import { DomainError } from "@/server/services/order.service";
import { writeAuditLog } from "@/server/services/audit.service";
import { replaceMenuItemModifiers } from "@/server/services/menu-modifier-admin.service";

function modifierAuditSnapshot(
  links: Array<{
    modifier: {
      name: string;
      isRequired: boolean;
      minChoices: number;
      maxChoices: number;
      options: Array<{
        name: string;
        priceDeltaCents: number;
        isActive: boolean;
        sortOrder: number;
      }>;
    };
  }>
) {
  return links.map(({ modifier }) => ({
    name: modifier.name,
    isRequired: modifier.isRequired,
    minChoices: modifier.minChoices,
    maxChoices: modifier.maxChoices,
    options: modifier.options.map((option) => ({
      name: option.name,
      priceDeltaCents: option.priceDeltaCents,
      isActive: option.isActive,
      sortOrder: option.sortOrder
    }))
  }));
}

export async function PATCH(request: Request, { params }: { params: { itemId: string } }) {
  try {
    const actor = await requireAuthActor(request);
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot update menu items");
    const existing = await db.menuItem.findUnique({
      where: { id: params.itemId },
      include: {
        translations: true,
        allergens: true,
        tags: true,
        images: true,
        modifiers: { include: { modifier: { include: { options: { orderBy: { sortOrder: "asc" } } } } } }
      }
    });
    if (!existing) throw new DomainError("NOT_FOUND", "Menu item not found");
    assertActorCanAccessRestaurant(actor, existing.restaurantId);
    const body = menuItemInputSchema.partial().parse(await request.json());
    const item = await db.$transaction(async (tx) => {
      await tx.menuItem.update({
        where: { id: params.itemId },
        data: {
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
          ...(body.translations
            ? {
                translations: {
                  deleteMany: {},
                  create: body.translations
                }
              }
            : {}),
          ...(body.allergenIds
            ? {
                allergens: {
                  deleteMany: {},
                  create: body.allergenIds.map((allergenId) => ({ allergenId }))
                }
              }
            : {}),
          ...(body.tagIds
            ? {
                tags: {
                  deleteMany: {},
                  create: body.tagIds.map((tagId) => ({ tagId }))
                }
              }
            : {}),
          ...(body.imageUrl
            ? {
                images: {
                  deleteMany: { isPrimary: true },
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
      if (body.modifiers) {
        await replaceMenuItemModifiers(tx, {
          restaurantId: existing.restaurantId,
          menuItemId: params.itemId,
          modifiers: body.modifiers
        });
      }
      return tx.menuItem.findUniqueOrThrow({
        where: { id: params.itemId },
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
      restaurantId: existing.restaurantId,
      userId: actor.id,
      action: "menu_item.update",
      entityType: "MenuItem",
      entityId: item.id,
      metadata: {
        changedFields: Object.keys(body),
        before: {
          categoryId: existing.categoryId,
          taxRateId: existing.taxRateId,
          basePriceCents: existing.basePriceCents,
          isActive: existing.isActive,
          isSoldOut: existing.isSoldOut,
          flags: {
            recommended: existing.isRecommended,
            signature: existing.isSignature,
            new: existing.isNew,
            alcohol: existing.isAlcohol
          },
          allergenIds: existing.allergens.map((row) => row.allergenId),
          tagIds: existing.tags.map((row) => row.tagId),
          primaryImage: existing.images.find((image) => image.isPrimary)?.url ?? null,
          modifierCount: existing.modifiers.length,
          modifiers: modifierAuditSnapshot(existing.modifiers)
        },
        after: {
          categoryId: item.categoryId,
          taxRateId: item.taxRateId,
          basePriceCents: item.basePriceCents,
          isActive: item.isActive,
          isSoldOut: item.isSoldOut,
          flags: {
            recommended: item.isRecommended,
            signature: item.isSignature,
            new: item.isNew,
            alcohol: item.isAlcohol
          },
          allergenIds: item.allergens.map((row) => row.allergenId),
          tagIds: item.tags.map((row) => row.tagId),
          primaryImage: item.images.find((image) => image.isPrimary)?.url ?? null,
          modifierCount: item.modifiers.length,
          modifiers: modifierAuditSnapshot(item.modifiers)
        }
      }
    });
    return ok({ item });
  } catch (error) {
    return handleRouteError(error);
  }
}
