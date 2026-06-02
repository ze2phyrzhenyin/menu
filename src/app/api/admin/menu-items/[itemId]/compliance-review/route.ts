import { db } from "@/lib/db";
import { canManageMenu } from "@/lib/permissions";
import { assertActorCanAccessRestaurant, requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { menuItemComplianceReviewInputSchema } from "@/server/schemas/menu.schema";
import { menuComplianceReviewFlags } from "@/server/services/menu-compliance-review.service";
import { writeAuditLog } from "@/server/services/audit.service";
import { DomainError } from "@/server/services/order.service";

export async function PATCH(request: Request, { params }: { params: { itemId: string } }) {
  try {
    const actor = await requireAuthActor(request);
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot review menu compliance");

    const menuItem = await db.menuItem.findUnique({
      where: { id: params.itemId },
      include: {
        complianceReview: true,
        taxRate: true,
        allergens: { include: { allergen: true } },
        tags: { include: { tag: true } }
      }
    });
    if (!menuItem) throw new DomainError("NOT_FOUND", "Menu item not found");
    assertActorCanAccessRestaurant(actor, menuItem.restaurantId);

    const body = menuItemComplianceReviewInputSchema.parse(await request.json());
    const fullyConfirmed = body.allergenStatus === "CONFIRMED" && body.dietaryTagStatus === "CONFIRMED" && body.tvaStatus === "CONFIRMED";
    const flags = menuComplianceReviewFlags({ ...menuItem, complianceReview: body });
    if (fullyConfirmed && flags.length > 0) {
      throw new DomainError("CONFLICT", "Resolve structured review flags before marking this item fully confirmed", { flags });
    }

    const now = new Date();
    const review = await db.menuItemComplianceReview.upsert({
      where: { menuItemId: menuItem.id },
      create: {
        restaurantId: menuItem.restaurantId,
        menuItemId: menuItem.id,
        allergenStatus: body.allergenStatus,
        dietaryTagStatus: body.dietaryTagStatus,
        tvaStatus: body.tvaStatus,
        notes: body.notes?.trim() || null,
        reviewedByUserId: actor.id,
        reviewedAt: now
      },
      update: {
        allergenStatus: body.allergenStatus,
        dietaryTagStatus: body.dietaryTagStatus,
        tvaStatus: body.tvaStatus,
        notes: body.notes?.trim() || null,
        reviewedByUserId: actor.id,
        reviewedAt: now
      },
      include: {
        reviewedBy: {
          select: { id: true, name: true, email: true, role: true }
        }
      }
    });

    await writeAuditLog({
      restaurantId: menuItem.restaurantId,
      userId: actor.id,
      action: "menu_item.compliance_review",
      entityType: "MenuItemComplianceReview",
      entityId: review.id,
      metadata: {
        menuItemId: menuItem.id,
        before: menuItem.complianceReview
          ? {
              allergenStatus: menuItem.complianceReview.allergenStatus,
              dietaryTagStatus: menuItem.complianceReview.dietaryTagStatus,
              tvaStatus: menuItem.complianceReview.tvaStatus,
              notes: menuItem.complianceReview.notes
            }
          : null,
        after: {
          allergenStatus: review.allergenStatus,
          dietaryTagStatus: review.dietaryTagStatus,
          tvaStatus: review.tvaStatus,
          notes: review.notes
        }
      }
    });

    return ok({ review });
  } catch (error) {
    return handleRouteError(error);
  }
}
