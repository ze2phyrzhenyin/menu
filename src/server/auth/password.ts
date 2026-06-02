import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;
export const LOCAL_DEMO_PASSWORD = "demo-password-replace-before-use";

function isLocalRuntime() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  return process.env.NODE_ENV !== "production" && (!appUrl || appUrl.includes("localhost") || appUrl.includes("127.0.0.1"));
}

export function assertPasswordAllowedForEnvironment(password: string) {
  if (password === LOCAL_DEMO_PASSWORD && !isLocalRuntime()) {
    throw new Error("Demo password is forbidden outside local development");
  }
}

export function hashPassword(password: string, salt = randomBytes(16).toString("base64url")) {
  if (password.length < 10) {
    throw new Error("Password must be at least 10 characters");
  }
  assertPasswordAllowedForEnvironment(password);
  const hash = scryptSync(password, salt, KEY_LENGTH).toString("base64url");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, passwordHash: string | null | undefined) {
  if (!passwordHash?.startsWith("scrypt$")) return false;
  const [, salt, storedHash] = passwordHash.split("$");
  if (!salt || !storedHash) return false;
  const candidate = scryptSync(password, salt, KEY_LENGTH);
  const stored = Buffer.from(storedHash, "base64url");
  return stored.length === candidate.length && timingSafeEqual(stored, candidate);
}
