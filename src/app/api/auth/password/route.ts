import { db } from "@/lib/db";
import { requireAuthActor } from "@/server/auth/guards";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { handleRouteError, ok } from "@/server/http";
import { changePasswordSchema } from "@/server/schemas/auth.schema";
import { writeAuditLog } from "@/server/services/audit.service";
import { DomainError } from "@/server/services/order.service";

export async function PATCH(request: Request) {
  try {
    const actor = await requireAuthActor(request);
    const body = changePasswordSchema.parse(await request.json());
    const user = await db.user.findUnique({ where: { id: actor.id } });
    if (!user || !verifyPassword(body.currentPassword, user.passwordHash)) {
      throw new DomainError("AUTHENTICATION_REQUIRED", "Current password is invalid");
    }
    await db.user.update({
      where: { id: user.id },
      data: { passwordHash: hashPassword(body.newPassword) }
    });
    await writeAuditLog({
      restaurantId: user.restaurantId,
      userId: user.id,
      action: "auth.password_change",
      entityType: "User",
      entityId: user.id,
      metadata: { sessionsRemainActive: true }
    });
    return ok({ changed: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
