import { db } from "@/lib/db";
import { hashPassword } from "@/server/auth/password";
import { hashToken, revokeAuthSessionsForUser } from "@/server/auth/session";
import { addHours, createSecureToken, getPublicAppUrl } from "@/server/auth/tokens";
import { sendAppEmail } from "@/server/email/provider";
import { DomainError } from "@/server/services/order.service";

export async function requestPasswordReset(input: { email: string }) {
  const email = input.email.trim().toLowerCase();
  const user = await db.user.findUnique({ where: { email }, include: { restaurant: true } });
  if (!user || !user.isActive) return { requested: true };

  const token = createSecureToken();
  const reset = await db.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: addHours(new Date(), 1)
    }
  });
  const resetUrl = `${getPublicAppUrl()}/fr/reset-password?token=${encodeURIComponent(token)}`;
  await sendAppEmail({
    restaurantId: user.restaurantId,
    userId: user.id,
    to: user.email,
    subject: "Reset your Smart Menu password",
    text: `Use this link to reset your Smart Menu password: ${resetUrl}`,
    metadata: { kind: "password_reset", passwordResetTokenId: reset.id }
  });
  return { requested: true, token, resetUrl };
}

export async function confirmPasswordReset(input: { token: string; newPassword: string }) {
  const reset = await db.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(input.token) },
    include: { user: true }
  });
  if (!reset || reset.usedAt || reset.expiresAt.getTime() <= Date.now() || !reset.user.isActive) {
    throw new DomainError("AUTHENTICATION_REQUIRED", "Password reset token is invalid or expired");
  }
  await db.$transaction(async (transaction) => {
    await transaction.user.update({
      where: { id: reset.userId },
      data: { passwordHash: hashPassword(input.newPassword) }
    });
    await transaction.passwordResetToken.update({
      where: { id: reset.id },
      data: { usedAt: new Date() }
    });
    await transaction.authSession.updateMany({
      where: { userId: reset.userId, revokedAt: null },
      data: { revokedAt: new Date() }
    });
    await transaction.auditLog.create({
      data: {
        restaurantId: reset.user.restaurantId,
        userId: reset.userId,
        action: "auth.password_reset_confirm",
        entityType: "PasswordResetToken",
        entityId: reset.id,
        metadata: { sessionsRevoked: true }
      }
    });
  });
  await revokeAuthSessionsForUser(reset.userId, "password_reset");
  return { changed: true };
}
