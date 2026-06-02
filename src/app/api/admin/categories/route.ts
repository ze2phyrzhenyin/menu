import { db } from "@/lib/db";
import { canManageMenu } from "@/lib/permissions";
import { requireRestaurantActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { categoryInputSchema } from "@/server/schemas/menu.schema";
import { DomainError } from "@/server/services/order.service";
import { listAdminCategories } from "@/server/services/admin.service";
import { writeAuditLog } from "@/server/services/audit.service";

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "demo-bistro"
    });
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot list categories");
    const categories = await listAdminCategories({
      restaurantId
    });
    return ok({ categories });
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
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot create categories");
    const body = categoryInputSchema.parse(await request.json());
    const category = await db.category.create({
      data: {
        restaurantId,
        sortOrder: body.sortOrder,
        translations: {
          create: body.translations.map((translation) => ({
            locale: translation.locale,
            name: translation.name,
            description: translation.description
          }))
        }
      },
      include: { translations: true }
    });
    await writeAuditLog({
      restaurantId,
      userId: actor.id,
      action: "category.create",
      entityType: "Category",
      entityId: category.id,
      metadata: { sortOrder: category.sortOrder }
    });
    return ok({ category }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
