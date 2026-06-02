import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { DomainError } from "@/server/services/order.service";

export type RateLimitOptions = {
  action: string;
  identifier: string;
  limit: number;
  windowSeconds: number;
  blockSeconds: number;
};

function hashRateLimitKey(action: string, identifier: string) {
  return createHash("sha256").update(`${action}:${identifier}`).digest("hex");
}

export function getClientIp(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwardedFor || request.headers.get("x-real-ip") || "local";
}

export function requestRateLimitIdentifier(request: Request, value: string) {
  return `${getClientIp(request)}:${value.trim().toLowerCase()}`;
}

export async function checkRateLimit(options: RateLimitOptions) {
  const now = new Date();
  const keyHash = hashRateLimitKey(options.action, options.identifier);
  const existing = await db.authRateLimit.findUnique({
    where: { keyHash_action: { keyHash, action: options.action } }
  });

  if (existing?.blockedUntil && existing.blockedUntil.getTime() > now.getTime()) {
    throw new DomainError("RATE_LIMITED", "Too many attempts. Try again later");
  }

  const windowExpired =
    !existing || now.getTime() - existing.windowStart.getTime() > options.windowSeconds * 1000;

  if (windowExpired) {
    await db.authRateLimit.upsert({
      where: { keyHash_action: { keyHash, action: options.action } },
      create: {
        keyHash,
        action: options.action,
        windowStart: now,
        attempts: 1
      },
      update: {
        windowStart: now,
        attempts: 1,
        blockedUntil: null
      }
    });
    return;
  }

  const attempts = existing.attempts + 1;
  const blockedUntil =
    attempts > options.limit ? new Date(now.getTime() + options.blockSeconds * 1000) : null;
  await db.authRateLimit.update({
    where: { id: existing.id },
    data: { attempts, blockedUntil }
  });

  if (blockedUntil) {
    throw new DomainError("RATE_LIMITED", "Too many attempts. Try again later");
  }
}
