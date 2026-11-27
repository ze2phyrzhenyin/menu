import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

type Severity = "pass" | "warn" | "fail";

export type ReadinessCheck = {
  code: string;
  severity: Severity;
  message: string;
};

type ReadinessOptions = {
  strict?: boolean;
  env?: Record<string, string | undefined>;
  rootDir?: string;
};

const placeholderPatterns = [/replace/i, /change-before/i, /demo-password/i, /local-dev/i, /example\.invalid/i];
const forbiddenProviderKeyPattern = /(^|_)(STRIPE|PAYMENT|POS|OPENAI|ANTHROPIC|AI)(_|$)/i;
const localDemoPassword = "demo-password-replace-before-use";

function hasPlaceholder(value: string | undefined) {
  if (!value) return true;
  return placeholderPatterns.some((pattern) => pattern.test(value));
}

function isLocalUrl(value: string | undefined) {
  if (!value) return false;
  try {
    const url = new URL(value);
    return ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  } catch {
    return false;
  }
}

function looksLikeEmail(value: string | undefined) {
  return Boolean(value && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value));
}

function normalizeDatabaseName(value: string | undefined) {
  if (!value) return "";
  try {
    return new URL(value).pathname.replace(/^\//, "");
  } catch {
    return value;
  }
}

function repoPath(rootDir: string, relativePath: string) {
  return join(rootDir, relativePath);
}

function push(checks: ReadinessCheck[], check: ReadinessCheck) {
  checks.push(check);
}

function forbiddenProviderKeys(env: Record<string, string | undefined>) {
  return Object.keys(env).filter((key) => forbiddenProviderKeyPattern.test(key) && env[key]);
}

export function runReadinessChecks({ strict = false, env = process.env, rootDir = process.cwd() }: ReadinessOptions = {}) {
  const checks: ReadinessCheck[] = [];
  const databaseUrl = env.DATABASE_URL;
  const testDatabaseUrl = env.TEST_DATABASE_URL;
  const appUrl = env.NEXT_PUBLIC_APP_URL;
  const e2eBaseUrl = env.E2E_BASE_URL;
  const authSecret = env.AUTH_SECRET;
  const emailProvider = env.EMAIL_PROVIDER ?? "console";

  push(checks, {
    code: "database-url",
    severity: databaseUrl ? "pass" : strict ? "fail" : "warn",
    message: databaseUrl ? "DATABASE_URL is configured." : "DATABASE_URL is missing; runtime database access will fail."
  });

  const dbName = normalizeDatabaseName(databaseUrl);
  const testDbName = normalizeDatabaseName(testDatabaseUrl);
  push(checks, {
    code: "test-database-url",
    severity:
      !testDatabaseUrl || testDatabaseUrl === databaseUrl || (strict && testDbName && !/test|disposable|e2e|integration/i.test(testDbName))
        ? strict
          ? "fail"
          : "warn"
        : "pass",
    message:
      !testDatabaseUrl
        ? "TEST_DATABASE_URL is missing; integration tests need a disposable database."
        : testDatabaseUrl === databaseUrl
          ? "TEST_DATABASE_URL must not point at DATABASE_URL."
          : strict && testDbName && !/test|disposable|e2e|integration/i.test(testDbName)
            ? `TEST_DATABASE_URL database name '${testDbName}' does not look disposable.`
            : "TEST_DATABASE_URL is separate from DATABASE_URL."
  });

  push(checks, {
    code: "app-url",
    severity: !appUrl || (strict && (isLocalUrl(appUrl) || !appUrl.startsWith("https://"))) ? (strict ? "fail" : "warn") : "pass",
    message:
      !appUrl
        ? "NEXT_PUBLIC_APP_URL is missing."
        : strict && isLocalUrl(appUrl)
          ? "NEXT_PUBLIC_APP_URL must not be localhost for staging-style readiness."
          : strict && !appUrl.startsWith("https://")
            ? "NEXT_PUBLIC_APP_URL must use https for staging-style readiness."
            : "NEXT_PUBLIC_APP_URL is configured."
  });

  push(checks, {
    code: "e2e-base-url",
    severity: !e2eBaseUrl || (strict && (isLocalUrl(e2eBaseUrl) || !e2eBaseUrl.startsWith("https://"))) ? (strict ? "fail" : "warn") : "pass",
    message:
      !e2eBaseUrl
        ? "E2E_BASE_URL is missing; browser smoke tests need a target origin."
        : strict && isLocalUrl(e2eBaseUrl)
          ? "E2E_BASE_URL must not be localhost for staging-style browser evidence."
          : strict && !e2eBaseUrl.startsWith("https://")
            ? "E2E_BASE_URL must use https for staging-style browser evidence."
            : "E2E_BASE_URL is configured."
  });

  push(checks, {
    code: "auth-secret",
    severity:
      !authSecret || authSecret.length < 32 || (strict && hasPlaceholder(authSecret))
        ? strict
          ? "fail"
          : "warn"
        : "pass",
    message:
      !authSecret
        ? "AUTH_SECRET is required before MFA or production-style auth."
        : authSecret.length < 32
          ? "AUTH_SECRET should be at least 32 characters."
          : strict && hasPlaceholder(authSecret)
            ? "AUTH_SECRET still looks like a placeholder or local development value."
            : "AUTH_SECRET length and placeholder checks passed."
  });

  push(checks, {
    code: "email-provider",
    severity: strict && ["console", "outbox"].includes(emailProvider) ? "fail" : "pass",
    message:
      strict && ["console", "outbox"].includes(emailProvider)
        ? "EMAIL_PROVIDER must be a real delivery provider before shared staging invitation/reset tests."
        : `EMAIL_PROVIDER=${emailProvider}.`
  });

  if (emailProvider === "resend") {
    push(checks, {
      code: "email-from",
      severity: !looksLikeEmail(env.EMAIL_FROM) || hasPlaceholder(env.EMAIL_FROM) ? (strict ? "fail" : "warn") : "pass",
      message:
        !env.EMAIL_FROM
          ? "EMAIL_FROM is required before staging invitation/reset delivery."
          : !looksLikeEmail(env.EMAIL_FROM)
            ? "EMAIL_FROM must be a valid sender address."
            : hasPlaceholder(env.EMAIL_FROM)
              ? "EMAIL_FROM still looks like a placeholder."
              : "EMAIL_FROM is configured."
    });
    push(checks, {
      code: "resend-api-key",
      severity: hasPlaceholder(env.RESEND_API_KEY) ? "fail" : "pass",
      message: hasPlaceholder(env.RESEND_API_KEY) ? "RESEND_API_KEY is missing or still a placeholder." : "RESEND_API_KEY is configured."
    });
  }

  push(checks, {
    code: "demo-password-env",
    severity:
      (env.E2E_PASSWORD === localDemoPassword ||
        env.DEMO_SEED_PASSWORD === localDemoPassword ||
        env.NEXT_PUBLIC_DEMO_LOGIN_PASSWORD === localDemoPassword ||
        Boolean(env.DEMO_SEED_PASSWORD && env.NEXT_PUBLIC_DEMO_LOGIN_PASSWORD && env.DEMO_SEED_PASSWORD !== env.NEXT_PUBLIC_DEMO_LOGIN_PASSWORD)) &&
      strict
        ? "fail"
        : "pass",
    message:
      env.E2E_PASSWORD === localDemoPassword && strict
        ? "E2E_PASSWORD is still the local demo password."
        : env.DEMO_SEED_PASSWORD === localDemoPassword && strict
          ? "DEMO_SEED_PASSWORD is still the local demo password."
        : env.NEXT_PUBLIC_DEMO_LOGIN_PASSWORD === localDemoPassword && strict
          ? "NEXT_PUBLIC_DEMO_LOGIN_PASSWORD is still the local demo password."
          : env.DEMO_SEED_PASSWORD && env.NEXT_PUBLIC_DEMO_LOGIN_PASSWORD && env.DEMO_SEED_PASSWORD !== env.NEXT_PUBLIC_DEMO_LOGIN_PASSWORD && strict
            ? "DEMO_SEED_PASSWORD and NEXT_PUBLIC_DEMO_LOGIN_PASSWORD must match for a self-test public demo."
          : "No local demo password was detected in public or E2E password configuration."
  });

  const v1ForbiddenKeys = forbiddenProviderKeys(env);
  push(checks, {
    code: "payment-pos-ai-boundary",
    severity: v1ForbiddenKeys.length > 0 ? (strict ? "fail" : "warn") : "pass",
    message:
      v1ForbiddenKeys.length > 0
        ? `V1-forbidden provider configuration detected: ${v1ForbiddenKeys.join(", ")}.`
        : "Payment, POS, and external AI provider keys are outside V1 and are not configured."
  });

  const pilotCsvPath = "docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv";
  if (existsSync(repoPath(rootDir, pilotCsvPath))) {
    const pilotCsv = readFileSync(repoPath(rootDir, pilotCsvPath), "utf8");
    const hasTechnicalPlaceholder = /Technical placeholder only|Pending restaurant reviewers/i.test(pilotCsv);
    const hasNeedsReview = /,NEEDS_REVIEW,/.test(pilotCsv) || /NEEDS_REVIEW/.test(pilotCsv);
    push(checks, {
      code: "au-gascon-pilot-signoff",
      severity: strict && (hasTechnicalPlaceholder || hasNeedsReview) ? "fail" : hasTechnicalPlaceholder || hasNeedsReview ? "warn" : "pass",
      message:
        hasTechnicalPlaceholder || hasNeedsReview
          ? "Au Gascon pilot CSV still contains placeholder or NEEDS_REVIEW rows; real restaurant sign-off is still required."
          : "Au Gascon pilot CSV no longer contains obvious placeholder review rows."
    });
  }

  const humanCsvPath = "docs/product/AU_GASCON_HUMAN_DECISION_INPUT.csv";
  if (existsSync(repoPath(rootDir, humanCsvPath))) {
    const humanCsv = readFileSync(repoPath(rootDir, humanCsvPath), "utf8");
    const openReviewRows = (humanCsv.match(/TO CONFIRM|NEEDS_REVIEW/g) ?? []).length;
    push(checks, {
      code: "au-gascon-full-signoff",
      severity: openReviewRows > 0 ? (strict ? "fail" : "warn") : "pass",
      message:
        openReviewRows > 0
          ? `Au Gascon full review sheet still has ${openReviewRows} open review markers; do not lock publication as real evidence yet.`
          : "Au Gascon full review sheet has no obvious open review markers."
    });
  }

  return checks;
}

export function summarizeReadiness(checks: ReadinessCheck[]) {
  return {
    pass: checks.filter((check) => check.severity === "pass").length,
    warn: checks.filter((check) => check.severity === "warn").length,
    fail: checks.filter((check) => check.severity === "fail").length
  };
}

function printChecks(checks: ReadinessCheck[]) {
  const summary = summarizeReadiness(checks);
  console.log(`readiness: ${summary.pass} pass, ${summary.warn} warn, ${summary.fail} fail`);
  for (const check of checks) {
    console.log(`[${check.severity}] ${check.code}: ${check.message}`);
  }
}

async function main() {
  const strict = process.argv.includes("--strict");
  const checks = runReadinessChecks({ strict });
  printChecks(checks);
  if (summarizeReadiness(checks).fail > 0) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown readiness error";
    console.error(`readiness failed: ${message}`);
    process.exitCode = 1;
  });
}
