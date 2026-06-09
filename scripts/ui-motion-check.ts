import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";

type Severity = "pass" | "warn" | "fail";

export type UiMotionCheck = {
  code: string;
  severity: Severity;
  message: string;
  file?: string;
  line?: number;
};

type UiMotionCheckOptions = {
  rootDir?: string;
  maxDurationMs?: number;
};

const defaultMaxDurationMs = 300;
const disallowedTransitionProperties = /\b(width|height|top|left|right|bottom|font-size|letter-spacing|filter|backdrop-filter)\b/i;

function push(checks: UiMotionCheck[], check: UiMotionCheck) {
  checks.push(check);
}

function parseArgs(argv: string[]) {
  const options: UiMotionCheckOptions = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = argv[index + 1];
    if (arg === "--root" && next) {
      options.rootDir = next;
      index += 1;
    }
    if (arg === "--max-duration-ms" && next) {
      options.maxDurationMs = Number(next);
      index += 1;
    }
  }
  return options;
}

function listFiles(rootDir: string, relativeDir: string, predicate: (path: string) => boolean): string[] {
  const fullDir = join(rootDir, relativeDir);
  if (!existsSync(fullDir)) return [];
  const files: string[] = [];
  for (const entry of readdirSync(fullDir)) {
    const fullPath = join(fullDir, entry);
    const relativePath = relative(rootDir, fullPath);
    if (entry === "node_modules" || entry === ".next") continue;
    if (statSync(fullPath).isDirectory()) {
      files.push(...listFiles(rootDir, relativePath, predicate));
    } else if (predicate(relativePath)) {
      files.push(relativePath);
    }
  }
  return files.sort();
}

function hasMotion(source: string) {
  return /@keyframes|\banimation\b|animation-|\btransition\b|transition-|scroll-behavior:\s*smooth|\btransform\s*:/.test(source.replace(/text-transform/g, ""));
}

function lineNumber(source: string, index: number) {
  return source.slice(0, index).split(/\r?\n/).length;
}

function durationMs(value: string, unit: string) {
  const numeric = Number(value);
  return unit === "s" ? numeric * 1000 : numeric;
}

function checkDurations(checks: UiMotionCheck[], path: string, source: string, maxDurationMs: number) {
  const pattern = /(\d*\.?\d+)(ms|s)\b/g;
  for (const match of source.matchAll(pattern)) {
    const valueMs = durationMs(match[1], match[2]);
    if (valueMs > maxDurationMs) {
      push(checks, {
        code: "duration-limit",
        severity: "fail",
        file: path,
        line: lineNumber(source, match.index ?? 0),
        message: `${path} uses ${match[0]}, above the ${maxDurationMs}ms UI motion limit.`
      });
    }
  }
}

function checkTransitionProperties(checks: UiMotionCheck[], path: string, source: string) {
  const lines = source.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!/\btransition\b|transition-/.test(line)) continue;
    const block = [line];
    for (let lookahead = index + 1; lookahead < lines.length && !block.join("\n").includes(";"); lookahead += 1) {
      block.push(lines[lookahead]);
    }
    const transitionText = block.join(" ");
    if (disallowedTransitionProperties.test(transitionText)) {
      push(checks, {
        code: "transition-property-boundary",
        severity: "fail",
        file: path,
        line: index + 1,
        message: `${path} transitions a layout-heavy or blur property: ${transitionText.trim()}`
      });
    }
  }
}

function checkReducedMotion(checks: UiMotionCheck[], path: string, source: string) {
  if (!hasMotion(source)) return;
  const hasReducedMotion = /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/.test(source);
  push(checks, {
    code: "reduced-motion",
    severity: hasReducedMotion ? "pass" : "fail",
    file: path,
    message: hasReducedMotion ? `${path} contains a reduced-motion fallback.` : `${path} uses motion without a reduced-motion fallback.`
  });

  if (/scroll-behavior:\s*smooth/.test(source) && !/scroll-behavior:\s*auto\s*!important|scroll-behavior:\s*auto/.test(source)) {
    push(checks, {
      code: "smooth-scroll-reduction",
      severity: "fail",
      file: path,
      message: `${path} uses smooth scrolling without reducing it to auto.`
    });
  }
}

function checkInfiniteAnimation(checks: UiMotionCheck[], path: string, source: string) {
  const pattern = /animation[^;{]*:[^;]*\binfinite\b/gi;
  for (const match of source.matchAll(pattern)) {
    push(checks, {
      code: "infinite-animation",
      severity: "fail",
      file: path,
      line: lineNumber(source, match.index ?? 0),
      message: `${path} uses an infinite animation; use explicit user-controlled feedback instead.`
    });
  }
}

export function runUiMotionChecks(options: UiMotionCheckOptions = {}) {
  const rootDir = options.rootDir ?? process.cwd();
  const maxDurationMs = options.maxDurationMs ?? defaultMaxDurationMs;
  const checks: UiMotionCheck[] = [];

  const motionSystemPath = "docs/product/UI_MOTION_SYSTEM.md";
  push(checks, {
    code: "motion-system-doc",
    severity: existsSync(join(rootDir, motionSystemPath)) ? "pass" : "fail",
    file: motionSystemPath,
    message: existsSync(join(rootDir, motionSystemPath))
      ? "UI motion system document exists."
      : "UI motion system document is required before motion implementation."
  });

  const motionSkillPath = ".agents/skills/smart-menu-ui-motion/SKILL.md";
  push(checks, {
    code: "motion-skill",
    severity: existsSync(join(rootDir, motionSkillPath)) ? "pass" : "fail",
    file: motionSkillPath,
    message: existsSync(join(rootDir, motionSkillPath))
      ? "UI motion skill exists."
      : "UI motion skill is required before motion implementation."
  });

  const cssFiles = listFiles(rootDir, "src", (path) => path.endsWith(".css"));
  for (const path of cssFiles) {
    const source = readFileSync(join(rootDir, path), "utf8");
    checkReducedMotion(checks, path, source);
    checkDurations(checks, path, source, maxDurationMs);
    checkTransitionProperties(checks, path, source);
    checkInfiniteAnimation(checks, path, source);
  }

  if (!checks.some((check) => check.severity === "fail")) {
    push(checks, {
      code: "ui-motion-ready",
      severity: "pass",
      message: "UI motion checks passed."
    });
  }

  return checks;
}

export function summarizeUiMotionChecks(checks: UiMotionCheck[]) {
  return {
    pass: checks.filter((check) => check.severity === "pass").length,
    warn: checks.filter((check) => check.severity === "warn").length,
    fail: checks.filter((check) => check.severity === "fail").length
  };
}

function printChecks(checks: UiMotionCheck[]) {
  const summary = summarizeUiMotionChecks(checks);
  console.log(`ui motion: ${summary.pass} pass, ${summary.warn} warn, ${summary.fail} fail`);
  for (const check of checks) {
    const location = check.file ? ` ${check.file}${check.line ? `:${check.line}` : ""}` : "";
    console.log(`[${check.severity}] ${check.code}${location}: ${check.message}`);
  }
}

async function main() {
  const checks = runUiMotionChecks(parseArgs(process.argv.slice(2)));
  printChecks(checks);
  if (summarizeUiMotionChecks(checks).fail > 0) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown UI motion check error";
    console.error(`ui motion check failed: ${message}`);
    process.exitCode = 1;
  });
}
