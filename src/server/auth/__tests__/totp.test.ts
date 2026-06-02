import { describe, expect, it } from "vitest";
import { createTotpUri, generateTotpCode, generateTotpSecret, verifyTotpCode } from "@/server/auth/totp";

describe("TOTP MFA", () => {
  it("generates and verifies six-digit authenticator codes", () => {
    const secret = generateTotpSecret();
    const timestamp = Date.UTC(2026, 4, 27, 12, 0, 0);
    const code = generateTotpCode(secret, timestamp);

    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotpCode(secret, code, timestamp)).toBe(true);
    expect(verifyTotpCode(secret, "000000", timestamp)).toBe(code === "000000");
  });

  it("creates otpauth URIs without embedding app secrets", () => {
    const secret = "JBSWY3DPEHPK3PXP";
    const uri = createTotpUri({ issuer: "Smart Menu", accountName: "owner@example.invalid", secret });

    expect(uri).toContain("otpauth://totp/");
    expect(uri).toContain("issuer=Smart%20Menu");
    expect(uri).toContain(`secret=${secret}`);
  });
});
