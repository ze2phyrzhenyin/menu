import { db } from "@/lib/db";
import { canManageUsers } from "@/lib/permissions";
import { requireAuthActor } from "@/server/auth/guards";
import { hashPassword } from "@/server/auth/password";
import { handleRouteError, ok } from "@/server/http";
import { userUpdateSchema } from "@/server/schemas/admin.schema";
import { assertCanManageTargetUser, assertUserRoleMatchesScope } from "@/server/services/admin-user-policy.service";
import { DomainError } from "@/server/services/order.service";
import { writeAuditLog } from "@/server/services/audit.service";

export async function PATCH(request: Request, { params }: { params: { userId: string } }) {
  try {
    const actor = await requireAuthActor(request);
    if (!canManageUsers(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot update users");
    const existing = await db.user.findUnique({ where: { id: params.userId } });
    if (!existing) throw new DomainError("NOT_FOUND", "User not found");
    assertCanManageTargetUser(actor, existing);
    const body = userUpdateSchema.parse(await request.json());
    assertUserRoleMatchesScope({ restaurantId: existing.restaurantId, role: body.role ?? existing.role });
    const user = await db.user.update({
      where: { id: params.userId },
      data: {
        name: body.name,
        role: body.role,
        isActive: body.isActive,
        ...(body.newPassword ? { passwordHash: hashPassword(body.newPassword) } : {})
      }
    });
    await writeAuditLog({
      restaurantId: user.restaurantId,
      userId: actor.id,
      action: "user.update",
      entityType: "User",
      entityId: user.id,
      metadata: {
        changedFields: Object.keys(body).filter((field) => field !== "newPassword"),
        passwordChanged: Boolean(body.newPassword),
        before: {
          name: existing.name,
          role: existing.role,
          isActive: existing.isActive
        },
        after: {
          name: user.name,
          role: user.role,
          isActive: user.isActive
        }
      }
    });
    return ok({ user: { id: user.id, email: user.email, name: user.name, role: user.role, isActive: user.isActive } });
  } catch (error) {
    return handleRouteError(error);
  }
}
