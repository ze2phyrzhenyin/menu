import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildPilotHandoffReport, renderPilotHandoffStatusMarkdown } from "../pilot-handoff";

const tempRoots: string[] = [];

function makeRoot() {
  const root = join(tmpdir(), `smart-menu-handoff-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  tempRoots.push(root);
  mkdirSync(join(root, "docs/product"), { recursive: true });
  mkdirSync(join(root, "docs/deployment"), { recursive: true });
  mkdirSync(join(root, "docs/security"), { recursive: true });
  mkdirSync(join(root, "test-results"), { recursive: true });
  return root;
}

function reviewedEnv() {
  return {
    DATABASE_URL: "postgresql://user:password@db.example.com:5432/smart_menu_staging",
    TEST_DATABASE_URL: "postgresql://user:password@db.example.com:5432/smart_menu_staging_disposable_test",
    NEXT_PUBLIC_APP_URL: "https://staging.example.com",
    E2E_BASE_URL: "https://staging.example.com",
    AUTH_SECRET: "staging-secret-32-plus-random-characters",
    EMAIL_PROVIDER: "resend",
    EMAIL_FROM: "ops@restaurant.example.com",
    RESEND_API_KEY: "re_123456789_realistic_test_value"
  };
}

afterEach(() => {
  for (const root of tempRoots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("pilot handoff report", () => {
  it("blocks handoff while real-world evidence and staging config are incomplete", () => {
    const root = makeRoot();
    writeFileSync(
      join(root, "docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv"),
      "sku,kitchen allergen status,source notes\nSOFTS-COCA-COLA-33CL,NEEDS_REVIEW,Technical placeholder only\n"
    );
    writeFileSync(join(root, "docs/product/AU_GASCON_HUMAN_DECISION_INPUT.csv"), "sku,status\nROW-1,TO CONFIRM\n");
    writeFileSync(join(root, "docs/deployment/REAL_DEVICE_QR_ACCEPTANCE.md"), "# Real Device\n\nStatus: PENDING_REAL_DEVICE\n");
    writeFileSync(join(root, "docs/security/STAGING_ACCOUNT_CLEANUP.md"), "# Accounts\n\nStatus: PENDING_STAGING_ACCOUNTS\n");
    writeFileSync(join(root, "package.json"), "{\"scripts\":{\"test:e2e:ops-pressure\":\"playwright test\"}}\n");

    const report = buildPilotHandoffReport({ env: {}, rootDir: root });

    expect(report.summary.blocked).toBe(5);
    expect(report.gates.map((gate) => [gate.code, gate.status])).toEqual(
      expect.arrayContaining([
        ["restaurant-signoff", "blocked"],
        ["staging-strict-readiness", "blocked"],
        ["real-device-qr-acceptance", "blocked"],
        ["staging-account-cleanup", "blocked"],
        ["ops-exception-rehearsal", "blocked"]
      ])
    );
  });

  it("passes all gates when reviewed config and evidence markers are present", () => {
    const root = makeRoot();
    writeFileSync(join(root, "docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv"), "sku,status\nSOFTS-COCA-COLA-33CL,CONFIRMED\n");
    writeFileSync(join(root, "docs/product/AU_GASCON_HUMAN_DECISION_INPUT.csv"), "sku,status\nROW-1,CONFIRMED\n");
    writeFileSync(join(root, "docs/deployment/REAL_DEVICE_QR_ACCEPTANCE.md"), "# Real Device\n\nStatus: PASSED_REAL_DEVICE\n");
    writeFileSync(join(root, "docs/security/STAGING_ACCOUNT_CLEANUP.md"), "# Accounts\n\nStatus: CONFIRMED\n");
    writeFileSync(join(root, "package.json"), "{\"scripts\":{\"test:e2e:ops-pressure\":\"playwright test\"}}\n");
    writeFileSync(join(root, "test-results/ops-pressure-staff.png"), "staff screenshot");
    writeFileSync(join(root, "test-results/ops-pressure-kitchen.png"), "kitchen screenshot");

    const report = buildPilotHandoffReport({ env: reviewedEnv(), rootDir: root });

    expect(report.summary).toEqual({ pass: 5, blocked: 0 });
    expect(report.gates.every((gate) => gate.status === "pass")).toBe(true);
  });

  it("renders a safe markdown status without marking blocked gates complete", () => {
    const root = makeRoot();
    writeFileSync(
      join(root, "docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv"),
      "sku,kitchen allergen status,source notes\nSOFTS-COCA-COLA-33CL,NEEDS_REVIEW,Technical placeholder only\n"
    );
    writeFileSync(join(root, "docs/product/AU_GASCON_HUMAN_DECISION_INPUT.csv"), "sku,status\nROW-1,TO CONFIRM\n");
    writeFileSync(join(root, "docs/deployment/REAL_DEVICE_QR_ACCEPTANCE.md"), "# Real Device\n\nStatus: PENDING_REAL_DEVICE\n");
    writeFileSync(join(root, "docs/security/STAGING_ACCOUNT_CLEANUP.md"), "# Accounts\n\nStatus: PENDING_STAGING_ACCOUNTS\n");
    writeFileSync(join(root, "package.json"), "{\"scripts\":{\"test:e2e:ops-pressure\":\"playwright test\"}}\n");

    const markdown = renderPilotHandoffStatusMarkdown(buildPilotHandoffReport({ env: {}, rootDir: root }));

    expect(markdown).toContain("Gate blocked: 5");
    expect(markdown).toContain("restaurant sign-off");
    expect(markdown).toContain("Do Not Input Without Real Evidence");
    expect(markdown).toContain("`PASSED_REAL_DEVICE`");
    expect(markdown).not.toContain("Status: PASSED_REAL_DEVICE");
    expect(markdown).not.toContain("Status: CONFIRMED");
  });
});
