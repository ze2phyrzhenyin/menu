import { describe, expect, it } from "vitest";
import { runReadinessChecks, summarizeReadiness } from "../readiness";

describe("readiness checks", () => {
  it("fails strict readiness for placeholder staging configuration", () => {
    const checks = runReadinessChecks({
      strict: true,
      env: {
        DATABASE_URL: "postgresql://user:password@localhost:5432/smart_menu_staging",
        TEST_DATABASE_URL: "postgresql://user:password@localhost:5432/smart_menu_staging",
        NEXT_PUBLIC_APP_URL: "http://localhost:3000",
        AUTH_SECRET: "local-dev-auth-secret-change-before-staging",
        EMAIL_PROVIDER: "console",
        E2E_PASSWORD: "demo-password-replace-before-use",
        STRIPE_SECRET_KEY: "sk_test_placeholder"
      }
    });

    expect(summarizeReadiness(checks).fail).toBeGreaterThan(0);
    expect(checks.filter((check) => check.severity === "fail").map((check) => check.code)).toEqual(
      expect.arrayContaining([
        "test-database-url",
        "app-url",
        "e2e-base-url",
        "auth-secret",
        "email-provider",
        "demo-password-env",
        "payment-pos-ai-boundary"
      ])
    );
  });

  it("passes core strict env checks for reviewed staging-style configuration", () => {
    const checks = runReadinessChecks({
      strict: true,
      env: {
        DATABASE_URL: "postgresql://user:password@db.example.invalid:5432/smart_menu_staging",
        TEST_DATABASE_URL: "postgresql://user:password@db.example.invalid:5432/smart_menu_staging_disposable_test",
        NEXT_PUBLIC_APP_URL: "https://staging.example.invalid",
        E2E_BASE_URL: "https://staging.example.invalid",
        AUTH_SECRET: "staging-secret-32-plus-random-characters",
        EMAIL_PROVIDER: "resend",
        EMAIL_FROM: "ops@restaurant.example.com",
        RESEND_API_KEY: "re_123456789_realistic_test_value"
      }
    });

    const failures = checks.filter(
      (check) => check.severity === "fail" && !["au-gascon-pilot-signoff", "au-gascon-full-signoff"].includes(check.code)
    );
    expect(failures).toEqual([]);
  });
});
