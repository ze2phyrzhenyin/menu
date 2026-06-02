import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { runReadinessChecks, summarizeReadiness, type ReadinessCheck } from "./readiness";

type GateStatus = "pass" | "blocked";

export type PilotHandoffGate = {
  code: string;
  label: string;
  status: GateStatus;
  message: string;
  evidence: string[];
  nextActions: string[];
};

export type PilotHandoffReport = {
  generatedAt: string;
  summary: { pass: number; blocked: number };
  readiness: ReturnType<typeof summarizeReadiness>;
  gates: PilotHandoffGate[];
};

type PilotHandoffOptions = {
  env?: Record<string, string | undefined>;
  rootDir?: string;
};

function repoPath(rootDir: string, relativePath: string) {
  return join(rootDir, relativePath);
}

function readOptional(rootDir: string, relativePath: string) {
  const target = repoPath(rootDir, relativePath);
  return existsSync(target) ? readFileSync(target, "utf8") : "";
}

function nonEmptyFile(rootDir: string, relativePath: string) {
  const target = repoPath(rootDir, relativePath);
  return existsSync(target) && statSync(target).size > 0;
}

function readinessByCode(checks: ReadinessCheck[], code: string) {
  return checks.find((check) => check.code === code);
}

function statusLinePassed(content: string, marker: string) {
  return new RegExp(`^Status:\\s*${marker}\\s*$`, "im").test(content);
}

function gate(input: Omit<PilotHandoffGate, "status"> & { blocked: boolean }): PilotHandoffGate {
  return {
    code: input.code,
    label: input.label,
    status: input.blocked ? "blocked" : "pass",
    message: input.message,
    evidence: input.evidence,
    nextActions: input.nextActions
  };
}

export function buildPilotHandoffReport({ env = process.env, rootDir = process.cwd() }: PilotHandoffOptions = {}): PilotHandoffReport {
  const readinessChecks = runReadinessChecks({ strict: true, env, rootDir });
  const pilotCheck = readinessByCode(readinessChecks, "au-gascon-pilot-signoff");
  const fullCheck = readinessByCode(readinessChecks, "au-gascon-full-signoff");
  const stagingFailures = readinessChecks.filter(
    (check) => check.severity === "fail" && !["au-gascon-pilot-signoff", "au-gascon-full-signoff"].includes(check.code)
  );
  const mobileAcceptance = readOptional(rootDir, "docs/deployment/REAL_DEVICE_QR_ACCEPTANCE.md");
  const accountCleanup = readOptional(rootDir, "docs/security/STAGING_ACCOUNT_CLEANUP.md");
  const packageJson = readOptional(rootDir, "package.json");
  const hasOpsPressureScript = packageJson.includes("\"test:e2e:ops-pressure\"");
  const hasOpsPressureEvidence =
    nonEmptyFile(rootDir, "test-results/ops-pressure-staff.png") && nonEmptyFile(rootDir, "test-results/ops-pressure-kitchen.png");

  const gates: PilotHandoffGate[] = [
    gate({
      code: "restaurant-signoff",
      label: "Au Gascon restaurant sign-off",
      blocked: [pilotCheck, fullCheck].some((check) => check && check.severity !== "pass"),
      message: [pilotCheck?.message, fullCheck?.message].filter(Boolean).join(" "),
      evidence: [
        "docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv",
        "docs/product/AU_GASCON_HUMAN_DECISION_INPUT.csv",
        "docs/product/AU_GASCON_PILOT_REVIEW_REQUEST.md"
      ],
      nextActions: [
        "Have owner, kitchen, and accounting reviewers replace placeholder rows with sourced decisions.",
        "Run `DATABASE_URL=... pnpm run menu:decisions:au-gascon -- --file docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv --dry-run`.",
        "Apply only after dry-run reports ready rows and no structured conflicts."
      ]
    }),
    gate({
      code: "staging-strict-readiness",
      label: "Staging strict readiness",
      blocked: stagingFailures.length > 0,
      message:
        stagingFailures.length > 0
          ? `${stagingFailures.length} staging configuration blocker(s): ${stagingFailures.map((check) => check.code).join(", ")}.`
          : "Strict staging configuration checks have no non-signoff failures.",
      evidence: ["pnpm run readiness:strict", "docs/deployment/STAGING_READINESS.md", "docs/deployment/CONFIG_REVIEW.md"],
      nextActions: [
        "Configure staging DATABASE_URL, TEST_DATABASE_URL, NEXT_PUBLIC_APP_URL, E2E_BASE_URL, AUTH_SECRET, and real email delivery outside the repo.",
        "Keep Stripe, POS, payment, deploy, release, and external AI provider variables unset for V1.",
        "Rerun `pnpm run readiness:strict` before sharing staging access."
      ]
    }),
    gate({
      code: "real-device-qr-acceptance",
      label: "Real phone QR acceptance",
      blocked: !statusLinePassed(mobileAcceptance, "PASSED_REAL_DEVICE"),
      message: statusLinePassed(mobileAcceptance, "PASSED_REAL_DEVICE")
        ? "Real-device QR evidence is marked passed."
        : "Real-device QR evidence is still pending; browser/mobile smoke is not a substitute for the physical phone check.",
      evidence: ["docs/deployment/REAL_DEVICE_QR_ACCEPTANCE.md", "pnpm run test:e2e:smoke"],
      nextActions: [
        "Run the QR flow on a real phone against the reviewed staging URL.",
        "Capture guest, staff, kitchen, served, close-session, and blocked-old-session evidence without secrets or customer personal data.",
        "Change the evidence document status to `PASSED_REAL_DEVICE` only after the manual run completes."
      ]
    }),
    gate({
      code: "staging-account-cleanup",
      label: "Production-style account cleanup",
      blocked: !statusLinePassed(accountCleanup, "CONFIRMED"),
      message: statusLinePassed(accountCleanup, "CONFIRMED")
        ? "Staging account cleanup is marked confirmed."
        : "Staging account cleanup is pending; demo passwords and scoped users must be reviewed before handoff.",
      evidence: ["docs/security/STAGING_ACCOUNT_CLEANUP.md", "docs/security/AUTH_HARDENING.md"],
      nextActions: [
        "Replace demo passwords and create scoped owner, waiter, and kitchen users.",
        "Confirm disabled users cannot log in or call staff/admin APIs.",
        "Confirm session revoke, trust state, MFA setup, reset, and invitation flows do not expose raw secrets."
      ]
    }),
    gate({
      code: "ops-exception-rehearsal",
      label: "Operations exception rehearsal",
      blocked: !hasOpsPressureScript || !hasOpsPressureEvidence,
      message:
        hasOpsPressureScript && hasOpsPressureEvidence
          ? "Ops pressure test script and latest screenshots are present."
          : "Ops pressure rehearsal evidence is missing or stale.",
      evidence: ["pnpm run test:e2e:ops-pressure", "test-results/ops-pressure-staff.png", "test-results/ops-pressure-kitchen.png"],
      nextActions: [
        "Run `DATABASE_URL=... pnpm run test:e2e:ops-pressure` against a disposable database.",
        "Review staff and kitchen screenshots for dense-queue readability, allergens, disabled actions, search, and sorting."
      ]
    })
  ];

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      pass: gates.filter((item) => item.status === "pass").length,
      blocked: gates.filter((item) => item.status === "blocked").length
    },
    readiness: summarizeReadiness(readinessChecks),
    gates
  };
}

function printReport(report: PilotHandoffReport) {
  console.log(`pilot handoff: ${report.summary.pass} pass, ${report.summary.blocked} blocked`);
  console.log(`readiness strict: ${report.readiness.pass} pass, ${report.readiness.warn} warn, ${report.readiness.fail} fail`);
  for (const item of report.gates) {
    console.log(`[${item.status}] ${item.code}: ${item.message}`);
    if (item.status === "blocked") {
      for (const action of item.nextActions) console.log(`  - ${action}`);
    }
  }
}

function markdownList(items: string[]) {
  return items.map((item) => `- ${item}`).join("\n");
}

export function renderPilotHandoffStatusMarkdown(report: PilotHandoffReport) {
  const rows = report.gates
    .map((item) => {
      const evidence = item.evidence.join("; ");
      const nextAction = item.nextActions[0] ?? "";
      return `| ${item.label} | ${item.status} | ${item.message} | ${evidence} | ${nextAction} |`;
    })
    .join("\n");
  const blockedActions = report.gates
    .filter((item) => item.status === "blocked")
    .map((item) => `### ${item.label}\n\n${markdownList(item.nextActions)}`)
    .join("\n\n");

  return `# Pilot Handoff Status

Generated at: ${report.generatedAt}

This file records current handoff inputs that can be stated from local validation. It does not create restaurant sign-off evidence, staging secrets, real-device evidence, or account-cleanup confirmation.

## Summary

- Gate pass: ${report.summary.pass}
- Gate blocked: ${report.summary.blocked}
- Strict readiness pass: ${report.readiness.pass}
- Strict readiness warn: ${report.readiness.warn}
- Strict readiness fail: ${report.readiness.fail}

## Current Gate Status

| Gate | Status | Current input recorded | Evidence | Required next input |
| --- | --- | --- | --- | --- |
${rows}

## Commands To Recheck

\`\`\`bash
pnpm run pilot:handoff
pnpm run pilot:handoff:strict
pnpm run readiness:strict
\`\`\`

## Blocked Gate Inputs

${blockedActions || "No blocked gates."}

## Safe-To-Input Now

- Ops pressure screenshot evidence paths.
- Current blocker descriptions.
- Commands to re-run.
- Pending status markers for items requiring real-world completion.

## Do Not Input Without Real Evidence

- \`PASSED_REAL_DEVICE\`
- \`CONFIRMED\` for staging account cleanup
- \`--apply\` for Au Gascon CSV decisions
- Real staging secrets or database URLs inside repository files
- Any payment, POS, deploy, release, receipt, invoice, or external AI provider credentials
`;
}

function main() {
  const report = buildPilotHandoffReport();
  if (process.argv.includes("--write-status")) {
    writeFileSync("docs/deployment/PILOT_HANDOFF_STATUS.md", renderPilotHandoffStatusMarkdown(report));
  }
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printReport(report);
  }
  if (process.argv.includes("--strict") && report.summary.blocked > 0) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
