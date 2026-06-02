import { createHash, randomBytes } from "node:crypto";
import type { Actor } from "@/lib/permissions";
import { db } from "@/lib/db";

export const SESSION_COOKIE_NAME = "smart_menu_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 10;

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function hashMetadata(value: string | null | undefined) {
  if (!value) return null;
  return createHash("sha256").update(value).digest("hex");
}

function requestIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

function deviceLabelFromUserAgent(userAgent: string | null) {
  if (!userAgent) return "Unknown browser";
  const family = /Firefox/i.test(userAgent)
    ? "Firefox"
    : /Edg/i.test(userAgent)
      ? "Edge"
      : /Chrome/i.test(userAgent)
        ? "Chrome"
        : /Safari/i.test(userAgent)
          ? "Safari"
          : "Browser";
  const device = /Mobile|Android|iPhone|iPad/i.test(userAgent) ? "mobile" : "desktop";
  const fingerprint = hashMetadata(userAgent)?.slice(0, 8);
  return `${family} ${device}${fingerprint ? ` ${fingerprint}` : ""}`;
}

async function classifySessionRisk(userId: string, userAgentHash: string | null, ipHash: string | null) {
  if (!userAgentHash && !ipHash) {
    return { riskLevel: "medium", riskReason: "missing_device_metadata" };
  }
  const trustedDevice = userAgentHash
    ? await db.authSession.findFirst({
        where: {
          userId,
          userAgentHash,
          trustStatus: "trusted",
          revokedAt: null
        },
        select: { id: true }
      })
    : null;
  if (trustedDevice) {
    return { riskLevel: "low", riskReason: null };
  }
  const familiarFingerprint =
    userAgentHash && ipHash
      ? await db.authSession.findFirst({
          where: {
            userId,
            userAgentHash,
            ipHash,
            revokedAt: null
          },
          select: { id: true }
        })
      : null;
  if (familiarFingerprint) {
    return { riskLevel: "low", riskReason: null };
  }
  return { riskLevel: "medium", riskReason: "new_device_or_location" };
}

function parseCookieHeader(cookieHeader: string | null) {
  const cookies = new Map<string, string>();
  for (const part of cookieHeader?.split(";") ?? []) {
    const [rawName, ...rawValue] = part.trim().split("=");
    if (!rawName) continue;
    cookies.set(rawName, decodeURIComponent(rawValue.join("=")));
  }
  return cookies;
}

export function getSessionTokenFromRequest(request: Request) {
  return parseCookieHeader(request.headers.get("cookie")).get(SESSION_COOKIE_NAME) ?? null;
}

export function createSessionCookieHeader(token: string) {
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE_SECONDS}`;
}

export function clearSessionCookieHeader() {
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export async function createAuthSession(userId: string, request?: Request) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user || !user.isActive) return null;
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);
  const userAgent = request?.headers.get("user-agent") ?? null;
  const userAgentHash = hashMetadata(userAgent);
  const ipHash = request ? hashMetadata(requestIp(request)) : null;
  const risk = await classifySessionRisk(user.id, userAgentHash, ipHash);
  await db.authSession.create({
    data: {
      userId: user.id,
      restaurantId: user.restaurantId,
      tokenHash: hashToken(token),
      userAgentHash,
      ipHash,
      deviceLabel: deviceLabelFromUserAgent(userAgent),
      trustStatus: "untrusted",
      riskLevel: risk.riskLevel,
      riskReason: risk.riskReason,
      expiresAt,
      lastSeenAt: new Date()
    }
  });
  return { token, expiresAt };
}

export async function listAuthSessionsForRequest(request: Request) {
  const token = getSessionTokenFromRequest(request);
  if (!token) return [];
  const current = await db.authSession.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true, userId: true }
  });
  if (!current) return [];
  const sessions = await db.authSession.findMany({
    where: {
      userId: current.userId,
      revokedAt: null,
      expiresAt: { gt: new Date() }
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      createdAt: true,
      expiresAt: true,
      lastSeenAt: true,
      revokedAt: true,
      revokedReason: true,
      deviceLabel: true,
      trustStatus: true,
      riskLevel: true,
      riskReason: true,
      trustedAt: true,
      userAgentHash: true,
      ipHash: true
    }
  });
  return sessions.map((session) => ({
    ...session,
    isCurrent: session.id === current.id,
    userAgentFingerprint: session.userAgentHash?.slice(0, 8) ?? null,
    ipFingerprint: session.ipHash?.slice(0, 8) ?? null
  }));
}

export async function trustAuthSessionById(request: Request, sessionId: string) {
  const token = getSessionTokenFromRequest(request);
  if (!token) return { trusted: false };
  const current = await db.authSession.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { userId: true }
  });
  if (!current) return { trusted: false };
  const result = await db.authSession.updateMany({
    where: {
      id: sessionId,
      userId: current.userId,
      revokedAt: null,
      expiresAt: { gt: new Date() }
    },
    data: {
      trustStatus: "trusted",
      riskLevel: "low",
      riskReason: null,
      trustedAt: new Date()
    }
  });
  return { trusted: result.count > 0 };
}

export async function revokeAuthSessionById(request: Request, sessionId: string) {
  const token = getSessionTokenFromRequest(request);
  if (!token) return { revoked: false };
  const current = await db.authSession.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { userId: true }
  });
  if (!current) return { revoked: false };
  const result = await db.authSession.updateMany({
    where: { id: sessionId, userId: current.userId, revokedAt: null },
    data: { revokedAt: new Date(), revokedReason: "user_revoked" }
  });
  return { revoked: result.count > 0 };
}

export async function revokeAuthSessionsForUser(userId: string, reason = "account_security") {
  await db.authSession.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date(), revokedReason: reason }
  });
}

export async function revokeAuthSession(request: Request) {
  const token = getSessionTokenFromRequest(request);
  if (!token) return;
  await db.authSession.updateMany({
    where: { tokenHash: hashToken(token), revokedAt: null },
    data: { revokedAt: new Date(), revokedReason: "logout" }
  });
}

export async function getAuthActor(request: Request): Promise<Actor | null> {
  const token = getSessionTokenFromRequest(request);
  if (!token) return null;
  const session = await db.authSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true }
  });
  if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) return null;
  if (!session.user.isActive) return null;
  await db.authSession.updateMany({
    where: { id: session.id },
    data: { lastSeenAt: new Date() }
  });
  return {
    id: session.user.id,
    role: session.user.role,
    restaurantId: session.user.restaurantId
  };
}
