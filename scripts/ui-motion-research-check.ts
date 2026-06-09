import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

type Severity = "pass" | "warn" | "fail";

export type UiMotionResearchCheck = {
  code: string;
  severity: Severity;
  message: string;
};

type ResearchEntry = {
  queryId?: string;
  url?: string;
  sourceTitle?: string;
  sourceType?: string;
  patternName?: string;
  whyUseful?: string;
  smartMenuFit?: string;
  applyToComponents?: string[];
  accessibilityNotes?: string;
  copyrightRisk?: string;
  decision?: string;
  rejectReason?: string;
};

type ResearchLedger = {
  version?: number;
  queries?: Array<{ id: string }>;
  entries?: ResearchEntry[];
};

type ResearchValidationOptions = {
  allowedQueryIds?: Iterable<string>;
};

const allowedSourceTypes = new Set(["official-doc", "public-product", "open-source", "case-study", "article"]);
const allowedFits = new Set(["guest-menu", "cart", "order-status", "staff", "kitchen", "staff-kitchen", "admin", "global"]);
const allowedDecisions = new Set(["adopt", "adapt", "reject"]);
const allowedCopyrightRisk = new Set(["low", "medium", "high"]);
const forbiddenImplementationTerms =
  /\b(stripe|online payments?|payment button|checkout|pos systems?|pos integration|cash register|receipt providers?|invoice automation|ai-generated price|ai (invents?|decides?|generates?).*(menu items?|prices?)|invent (menu items?|prices?)|decide prices?)\b/i;

function push(checks: UiMotionResearchCheck[], check: UiMotionResearchCheck) {
  checks.push(check);
}

function requiredText(value: unknown) {
  return typeof value === "string" && value.trim().length >= 8;
}

function validUrl(value: unknown) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && !["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  } catch {
    return false;
  }
}

function pathLooksScoped(path: string) {
  return (
    path.startsWith("src/components/") ||
    (path.startsWith("src/app/") && !path.startsWith("src/app/api/")) ||
    path.startsWith("docs/product/") ||
    path === "src/app/globals.css"
  );
}

function hasReducedMotionNote(entry: ResearchEntry) {
  return /prefers-reduced-motion|reduced motion/i.test(entry.accessibilityNotes ?? "");
}

function entryText(entry: ResearchEntry) {
  return [entry.patternName, entry.whyUseful, entry.smartMenuFit, entry.accessibilityNotes].filter(Boolean).join(" ");
}

function loadCanonicalQueryIds(rootDir: string) {
  const manifestPath = "docs/product/UI_MOTION_RESEARCH_QUERIES.json";
  const fullPath = join(rootDir, manifestPath);
  if (!existsSync(fullPath)) throw new Error(`${manifestPath} does not exist.`);
  const parsed = JSON.parse(readFileSync(fullPath, "utf8")) as { queries?: Array<{ id?: string }> };
  const ids = (parsed.queries ?? []).map((query) => query.id).filter((id): id is string => Boolean(id));
  if (ids.length === 0) throw new Error(`${manifestPath} must include query ids.`);
  return ids;
}

export function validateResearchLedger(ledger: ResearchLedger, options: ResearchValidationOptions = {}) {
  const checks: UiMotionResearchCheck[] = [];

  push(checks, {
    code: "ledger-version",
    severity: ledger.version === 1 ? "pass" : "fail",
    message: ledger.version === 1 ? "Research ledger version is 1." : "Research ledger version must be 1."
  });

  const queryIds = new Set((ledger.queries ?? []).map((query) => query.id));
  push(checks, {
    code: "ledger-queries",
    severity: queryIds.size > 0 ? "pass" : "fail",
    message: queryIds.size > 0 ? `Research ledger includes ${queryIds.size} query id(s).` : "Research ledger must include query ids."
  });

  const allowedQueryIds = new Set(options.allowedQueryIds ?? queryIds);
  const unknownLedgerQueryIds = [...queryIds].filter((queryId) => !allowedQueryIds.has(queryId));
  push(checks, {
    code: "canonical-query-ids",
    severity: unknownLedgerQueryIds.length === 0 && allowedQueryIds.size > 0 ? "pass" : "fail",
    message:
      unknownLedgerQueryIds.length === 0 && allowedQueryIds.size > 0
        ? "Research ledger query ids are anchored to the canonical manifest."
        : `Research ledger has unknown query id(s): ${unknownLedgerQueryIds.join(", ") || "none available"}.`
  });

  const entries = ledger.entries ?? [];
  push(checks, {
    code: "ledger-entries",
    severity: entries.length > 0 ? "pass" : "fail",
    message: entries.length > 0 ? `Research ledger includes ${entries.length} source entry/entries.` : "Research ledger must include at least one source entry before implementation."
  });

  entries.forEach((entry, index) => {
    const label = `entry-${index + 1}`;
    const decision = entry.decision ?? "";

    if (!entry.queryId || !queryIds.has(entry.queryId)) {
      push(checks, { code: `${label}-query`, severity: "fail", message: `${label} must reference a known queryId.` });
    }
    if (entry.queryId && !allowedQueryIds.has(entry.queryId)) {
      push(checks, { code: `${label}-canonical-query`, severity: "fail", message: `${label} queryId is not in the canonical research manifest.` });
    }
    if (!validUrl(entry.url)) {
      push(checks, { code: `${label}-url`, severity: "fail", message: `${label} must include a valid external http(s) URL.` });
    }
    if (!entry.sourceType || !allowedSourceTypes.has(entry.sourceType)) {
      push(checks, { code: `${label}-source-type`, severity: "fail", message: `${label} has an unsupported sourceType.` });
    }
    if (!requiredText(entry.sourceTitle) || !requiredText(entry.patternName) || !requiredText(entry.whyUseful)) {
      push(checks, { code: `${label}-description`, severity: "fail", message: `${label} needs sourceTitle, patternName, and whyUseful text.` });
    }
    if (!entry.smartMenuFit || !allowedFits.has(entry.smartMenuFit)) {
      push(checks, { code: `${label}-fit`, severity: "fail", message: `${label} must map to an allowed Smart Menu surface.` });
    }
    if (!Array.isArray(entry.applyToComponents) || entry.applyToComponents.length === 0 || !entry.applyToComponents.every(pathLooksScoped)) {
      push(checks, { code: `${label}-components`, severity: "fail", message: `${label} must list scoped frontend or product-doc component paths.` });
    }
    if (!entry.copyrightRisk || !allowedCopyrightRisk.has(entry.copyrightRisk)) {
      push(checks, { code: `${label}-copyright-risk`, severity: "fail", message: `${label} must declare copyrightRisk as low, medium, or high.` });
    }
    if (!allowedDecisions.has(decision)) {
      push(checks, { code: `${label}-decision`, severity: "fail", message: `${label} must declare decision as adopt, adapt, or reject.` });
    }
    if (decision === "reject" && !requiredText(entry.rejectReason)) {
      push(checks, { code: `${label}-reject-reason`, severity: "fail", message: `${label} rejected entries must include rejectReason.` });
    }
    if ((decision === "adopt" || decision === "adapt") && !hasReducedMotionNote(entry)) {
      push(checks, { code: `${label}-reduced-motion`, severity: "fail", message: `${label} adopted/adapted entries must mention reduced motion.` });
    }
    if (entry.copyrightRisk === "high" && decision !== "reject") {
      push(checks, { code: `${label}-copyright-boundary`, severity: "fail", message: `${label} high copyright risk sources must be rejected.` });
    }
    if (forbiddenImplementationTerms.test(entryText(entry))) {
      push(checks, { code: `${label}-v1-boundary`, severity: "fail", message: `${label} appears to cross payment, POS, receipt, or AI boundaries.` });
    }
  });

  if (!checks.some((check) => check.severity === "fail")) {
    push(checks, {
      code: "research-ledger-ready",
      severity: "pass",
      message: "Research ledger is ready for scoped UI motion implementation."
    });
  }

  return checks;
}

export function summarizeResearchChecks(checks: UiMotionResearchCheck[]) {
  return {
    pass: checks.filter((check) => check.severity === "pass").length,
    warn: checks.filter((check) => check.severity === "warn").length,
    fail: checks.filter((check) => check.severity === "fail").length
  };
}

function parseArgs(argv: string[]) {
  let ledgerPath = "";
  let rootDir = process.cwd();
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = argv[index + 1];
    if (arg === "--ledger" && next) {
      ledgerPath = next;
      index += 1;
    }
    if (arg === "--root" && next) {
      rootDir = next;
      index += 1;
    }
  }
  return { ledgerPath, rootDir };
}

function printChecks(checks: UiMotionResearchCheck[]) {
  const summary = summarizeResearchChecks(checks);
  console.log(`ui motion research: ${summary.pass} pass, ${summary.warn} warn, ${summary.fail} fail`);
  for (const check of checks) {
    console.log(`[${check.severity}] ${check.code}: ${check.message}`);
  }
}

async function main() {
  const { ledgerPath, rootDir } = parseArgs(process.argv.slice(2));
  if (!ledgerPath) throw new Error("Pass --ledger <path>.");
  const fullPath = join(rootDir, ledgerPath);
  if (!existsSync(fullPath)) throw new Error(`${ledgerPath} does not exist.`);
  const ledger = JSON.parse(readFileSync(fullPath, "utf8")) as ResearchLedger;
  const checks = validateResearchLedger(ledger, { allowedQueryIds: loadCanonicalQueryIds(rootDir) });
  printChecks(checks);
  if (summarizeResearchChecks(checks).fail > 0) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown UI motion research check error";
    console.error(`ui motion research check failed: ${message}`);
    process.exitCode = 1;
  });
}
