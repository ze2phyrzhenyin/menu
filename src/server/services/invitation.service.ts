import type { UserRole } from "@prisma/client";
import { db } from "@/lib/db";
import { hashPassword } from "@/server/auth/password";
import { hashToken } from "@/server/auth/session";
import { addDays, createSecureToken, getPublicAppUrl } from "@/server/auth/tokens";
import { sendAppEmail } from "@/server/email/provider";
import { writeAuditLog } from "@/server/services/audit.service";
import { assertRestaurantUserRole } from "@/server/services/admin-user-policy.service";
import { DomainError } from "@/server/services/order.service";

export async function listUserInvitations(input: { restaurantId: string }) {
  return db.userInvitation.findMany({
    where: { restaurantId: input.restaurantId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      acceptedAt: true,
      revokedAt: true,
      expiresAt: true,
      createdAt: true
    }
  });
}

export async function createUserInvitation(input: {
  restaurantId: string;
  email: string;
  name: string;
  role: UserRole;
  invitedByUserId?: string | null;
}) {
  assertRestaurantUserRole(input.role);
  const email = input.email.trim().toLowerCase();
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) throw new DomainError("CONFLICT", "A user with this email already exists");

  const token = createSecureToken();
  const invitation = await db.userInvitation.create({
    data: {
      restaurantId: input.restaurantId,
      email,
      name: input.name,
      role: input.role,
      tokenHash: hashToken(token),
      invitedByUserId: input.invitedByUserId ?? null,
      expiresAt: addDays(new Date(), 7)
    }
  });
  const inviteUrl = `${getPublicAppUrl()}/fr/accept-invitation?token=${encodeURIComponent(token)}`;
  await sendAppEmail({
    restaurantId: input.restaurantId,
    to: email,
    subject: "Invitation to Smart Menu",
    text: `You have been invited to Smart Menu. Open this link to set your password: ${inviteUrl}`,
    metadata: { kind: "user_invitation", invitationId: invitation.id }
  });
  await writeAuditLog({
    restaurantId: input.restaurantId,
    userId: input.invitedByUserId ?? null,
    action: "user.invite",
    entityType: "UserInvitation",
    entityId: invitation.id,
    metadata: { email, role: input.role }
  });
  return { invitation, token, inviteUrl };
}

export async function acceptUserInvitation(input: { token: string; password: string; name?: string }) {
  const tokenHash = hashToken(input.token);
  const invitation = await db.userInvitation.findUnique({ where: { tokenHash } });
  if (!invitation || invitation.revokedAt || invitation.acceptedAt || invitation.expiresAt.getTime() <= Date.now()) {
    throw new DomainError("AUTHENTICATION_REQUIRED", "Invitation is invalid or expired");
  }
  const email = invitation.email.toLowerCase();
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) throw new DomainError("CONFLICT", "A user with this email already exists");

  return db.$transaction(async (transaction) => {
    const user = await transaction.user.create({
      data: {
        restaurantId: invitation.restaurantId,
        email,
        name: input.name ?? invitation.name,
        role: invitation.role,
        passwordHash: hashPassword(input.password),
        isActive: true
      }
    });
    await transaction.userInvitation.update({
      where: { id: invitation.id },
      data: { acceptedAt: new Date(), acceptedUserId: user.id }
    });
    await transaction.auditLog.create({
      data: {
        restaurantId: invitation.restaurantId,
        userId: user.id,
        action: "user.invitation_accept",
        entityType: "UserInvitation",
        entityId: invitation.id,
        metadata: { email }
      }
    });
    return { user };
  });
}
