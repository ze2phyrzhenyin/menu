import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { decryptSecret, encryptSecret } from "@/server/auth/secret-box";
import { createAuthSession, hashToken } from "@/server/auth/session";
import { createSecureToken, addHours } from "@/server/auth/tokens";
import { createTotpUri, generateTotpSecret, verifyTotpCode } from "@/server/auth/totp";
import { writeAuditLog } from "@/server/services/audit.service";
import { DomainError } from "@/server/services/order.service";

export async function userRequiresMfa(userId: string) {
  const count = await db.mfaFactor.count({ where: { userId, enabledAt: { not: null } } });
  return count > 0;
}

export async function startTotpSetup(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user || !user.isActive) throw new DomainError("AUTHENTICATION_REQUIRED", "Authentication required");
  const secret = generateTotpSecret();
  const factor = await db.mfaFactor.create({
    data: {
      userId,
      type: "TOTP",
      secretCiphertext: encryptSecret(secret)
    }
  });
  return {
    factorId: factor.id,
    secret,
    otpauthUrl: createTotpUri({ issuer: "Smart Menu", accountName: user.email, secret })
  };
}

export async function confirmTotpSetup(input: { userId: string; factorId: string; code: string }) {
  const factor = await db.mfaFactor.findFirst({ where: { id: input.factorId, userId: input.userId } });
  if (!factor) throw new DomainError("NOT_FOUND", "MFA factor not found");
  const secret = decryptSecret(factor.secretCiphertext);
  if (!verifyTotpCode(secret, input.code)) throw new DomainError("AUTHENTICATION_REQUIRED", "Invalid MFA code");
  const { updated, recoveryCodes } = await db.$transaction(async (transaction) => {
    const enabledFactor = await transaction.mfaFactor.update({
      where: { id: factor.id },
      data: { enabledAt: new Date(), lastUsedAt: new Date() }
    });
    await transaction.mfaRecoveryCode.deleteMany({ where: { userId: input.userId, usedAt: null } });
    const codes = createRecoveryCodes();
    await transaction.mfaRecoveryCode.createMany({
      data: codes.map((code) => ({
        userId: input.userId,
        codeHash: hashToken(normalizeRecoveryCode(code))
      }))
    });
    await transaction.auditLog.create({
      data: {
        restaurantId: null,
        userId: input.userId,
        action: "auth.mfa_enable",
        entityType: "MfaFactor",
        entityId: factor.id,
        metadata: { type: "TOTP", recoveryCodeCount: codes.length }
      }
    });
    return { updated: enabledFactor, recoveryCodes: codes };
  });
  return {
    factor: { id: updated.id, type: updated.type, label: updated.label, enabledAt: updated.enabledAt },
    recoveryCodes
  };
}

export async function listMfaFactors(userId: string) {
  return db.mfaFactor.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { id: true, type: true, label: true, enabledAt: true, lastUsedAt: true, createdAt: true }
  });
}

export async function deleteMfaFactor(input: { userId: string; factorId: string }) {
  const result = await db.mfaFactor.deleteMany({ where: { id: input.factorId, userId: input.userId } });
  const remaining = await db.mfaFactor.count({ where: { userId: input.userId, enabledAt: { not: null } } });
  if (result.count > 0 && remaining === 0) {
    await db.mfaRecoveryCode.deleteMany({ where: { userId: input.userId, usedAt: null } });
  }
  if (result.count > 0) {
    await writeAuditLog({
      userId: input.userId,
      action: "auth.mfa_disable",
      entityType: "MfaFactor",
      entityId: input.factorId,
      metadata: { remainingEnabledFactors: remaining }
    });
  }
  return { deleted: result.count > 0 };
}

function normalizeRecoveryCode(code: string) {
  return code.trim().toUpperCase().replace(/\s+/g, "");
}

function createRecoveryCode() {
  const raw = randomBytes(9)
    .toString("base64url")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 12)
    .padEnd(12, "X");
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

function createRecoveryCodes(count = 8) {
  const codes = new Set<string>();
  while (codes.size < count) codes.add(createRecoveryCode());
  return Array.from(codes);
}

export async function listMfaRecoveryCodeStatus(userId: string) {
  const [unusedCount, usedCount] = await Promise.all([
    db.mfaRecoveryCode.count({ where: { userId, usedAt: null } }),
    db.mfaRecoveryCode.count({ where: { userId, usedAt: { not: null } } })
  ]);
  return { unusedCount, usedCount };
}

export async function regenerateMfaRecoveryCodes(userId: string) {
  const enabledFactors = await db.mfaFactor.count({ where: { userId, enabledAt: { not: null } } });
  if (enabledFactors === 0) {
    throw new DomainError("FORBIDDEN", "Enable MFA before generating recovery codes");
  }
  const recoveryCodes = createRecoveryCodes();
  await db.$transaction(async (transaction) => {
    await transaction.mfaRecoveryCode.deleteMany({ where: { userId, usedAt: null } });
    await transaction.mfaRecoveryCode.createMany({
      data: recoveryCodes.map((code) => ({
        userId,
        codeHash: hashToken(normalizeRecoveryCode(code))
      }))
    });
    await transaction.auditLog.create({
      data: {
        restaurantId: null,
        userId,
        action: "auth.mfa_recovery_codes_generate",
        entityType: "MfaRecoveryCode",
        metadata: { count: recoveryCodes.length }
      }
    });
  });
  return { recoveryCodes };
}

export async function createMfaChallenge(userId: string) {
  const token = createSecureToken();
  await db.mfaChallenge.create({
    data: {
      userId,
      challengeHash: hashToken(token),
      expiresAt: addHours(new Date(), 1 / 12)
    }
  });
  return { challengeToken: token };
}

export async function completeMfaChallenge(input: { challengeToken: string; code: string; request?: Request }) {
  const challenge = await db.mfaChallenge.findUnique({
    where: { challengeHash: hashToken(input.challengeToken) },
    include: { user: { include: { restaurant: true, mfaFactors: { where: { enabledAt: { not: null } } } } } }
  });
  if (!challenge || challenge.usedAt || challenge.expiresAt.getTime() <= Date.now() || !challenge.user.isActive) {
    throw new DomainError("AUTHENTICATION_REQUIRED", "MFA challenge is invalid or expired");
  }
  const validFactor = challenge.user.mfaFactors.find((factor) => verifyTotpCode(decryptSecret(factor.secretCiphertext), input.code));
  const recoveryCode = validFactor
    ? null
    : await db.mfaRecoveryCode.findUnique({
        where: { codeHash: hashToken(normalizeRecoveryCode(input.code)) }
      });
  if (!validFactor && (!recoveryCode || recoveryCode.userId !== challenge.userId || recoveryCode.usedAt)) {
    throw new DomainError("AUTHENTICATION_REQUIRED", "Invalid MFA code");
  }
  await db.$transaction(async (transaction) => {
    await transaction.mfaChallenge.update({ where: { id: challenge.id }, data: { usedAt: new Date() } });
    if (validFactor) {
      await transaction.mfaFactor.update({ where: { id: validFactor.id }, data: { lastUsedAt: new Date() } });
    }
    if (recoveryCode) {
      await transaction.mfaRecoveryCode.update({ where: { id: recoveryCode.id }, data: { usedAt: new Date() } });
    }
  });
  const session = await createAuthSession(challenge.userId, input.request);
  if (!session) throw new DomainError("AUTHENTICATION_REQUIRED", "Could not create session");
  return { session, user: challenge.user };
}
