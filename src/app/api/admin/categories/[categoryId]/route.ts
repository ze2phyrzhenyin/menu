import { db } from "@/lib/db";
import { canManageMenu } from "@/lib/permissions";
import { assertActorCanAccessRestaurant, requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { categoryInputSchema } from "@/server/schemas/menu.schema";
import { DomainError } from "@/server/services/order.service";
import { writeAuditLog } from "@/server/services/audit.service";

export async function PATCH(request: Request, { params }: { params: { categoryId: string } }) {
  try {
    const actor = await requireAuthActor(request);
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot update categories");
    const existing = await db.category.findUnique({ where: { id: params.categoryId }, include: { translations: true } });
    if (!existing) throw new DomainError("NOT_FOUND", "Category not found");
    assertActorCanAccessRestaurant(actor, existing.restaurantId);
    const body = categoryInputSchema.partial().parse(await request.json());
    const category = await db.category.update({
      where: { id: params.categoryId },
      data: {
        sortOrder: body.sortOrder,
        ...(body.translations
          ? {
              translations: {
                deleteMany: {},
                create: body.translations
              }
            }
          : {})
      },
      include: { translations: true }
    });
    await writeAuditLog({
      restaurantId: existing.restaurantId,
      userId: actor.id,
      action: "category.update",
      entityType: "Category",
      entityId: category.id,
      metadata: {
        changedFields: Object.keys(body),
        before: {
          sortOrder: existing.sortOrder,
          translations: existing.translations.map((translation) => ({
            locale: translation.locale,
            name: translation.name
          }))
        },
        after: {
          sortOrder: category.sortOrder,
          translations: category.translations.map((translation) => ({
            locale: translation.locale,
            name: translation.name
          }))
        }
      }
    });
    return ok({ category });
  } catch (error) {
    return handleRouteError(error);
  }
}
