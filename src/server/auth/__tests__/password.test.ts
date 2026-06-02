import { afterEach, describe, expect, it, vi } from "vitest";
import { LOCAL_DEMO_PASSWORD, assertPasswordAllowedForEnvironment, hashPassword, verifyPassword } from "@/server/auth/password";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("password auth", () => {
  it("verifies scrypt password hashes", () => {
    const hash = hashPassword("demo-password-replace-before-use", "fixed-salt");
    expect(hash).toMatch(/^scrypt\$/);
    expect(verifyPassword("demo-password-replace-before-use", hash)).toBe(true);
    expect(verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("does not accept legacy placeholder hashes", () => {
    expect(verifyPassword("demo-password-replace-before-use", "DEMO_HASH_REPLACE_IN_PRODUCTION")).toBe(false);
  });

  it("blocks the local demo password in production-style runtime", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://staging.example.invalid");

    expect(() => assertPasswordAllowedForEnvironment(LOCAL_DEMO_PASSWORD)).toThrow(/demo password/i);
  });
});
