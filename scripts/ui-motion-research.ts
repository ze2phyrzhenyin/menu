import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

type ResearchManifest = {
  version: number;
  sourcePolicy: {
    preferredSourceTypes: string[];
    preferredDomains: string[];
    mustAvoid: string[];
  };
  queries: Array<{
    id: string;
    surface: string;
    query: string;
    targetComponents: string[];
    patternsToLookFor: string[];
  }>;
};

type ResearchOptions = {
  rootDir?: string;
  date?: string;
  write?: boolean;
  outDir?: string;
};

const manifestPath = "docs/product/UI_MOTION_RESEARCH_QUERIES.json";

function isoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseArgs(argv: string[]) {
  const options: ResearchOptions = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = argv[index + 1];
    if (arg === "--write") options.write = true;
    if (arg === "--root" && next) {
      options.rootDir = next;
      index += 1;
    }
    if (arg === "--date" && next) {
      options.date = next;
      index += 1;
    }
    if (arg === "--out-dir" && next) {
      options.outDir = next;
      index += 1;
    }
  }
  return options;
}

export function loadResearchManifest(rootDir = process.cwd()): ResearchManifest {
  const fullPath = join(rootDir, manifestPath);
  if (!existsSync(fullPath)) throw new Error(`${manifestPath} is missing.`);
  const parsed = JSON.parse(readFileSync(fullPath, "utf8")) as ResearchManifest;
  if (parsed.version !== 1) throw new Error("UI motion research manifest version must be 1.");
  if (!Array.isArray(parsed.queries) || parsed.queries.length === 0) throw new Error("Research manifest must include queries.");
  return parsed;
}

export function buildResearchLedgerTemplate(manifest: ResearchManifest) {
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    sourcePolicy: manifest.sourcePolicy,
    queries: manifest.queries.map((query) => ({
      id: query.id,
      surface: query.surface,
      query: query.query,
      targetComponents: query.targetComponents
    })),
    entries: []
  };
}

export function renderResearchBrief(manifest: ResearchManifest) {
  const lines = [
    "# UI Motion Research Brief",
    "",
    "Use this brief before implementing frontend motion. Search results must be recorded in a research ledger and checked with `pnpm run ui:motion:research:check`.",
    "",
    "## Source Policy",
    "",
    `Preferred source types: ${manifest.sourcePolicy.preferredSourceTypes.join(", ")}.`,
    `Preferred domains: ${manifest.sourcePolicy.preferredDomains.join(", ")}.`,
    "",
    "Avoid:",
    ...manifest.sourcePolicy.mustAvoid.map((item) => `- ${item}`),
    "",
    "## Queries"
  ];

  for (const query of manifest.queries) {
    lines.push(
      "",
      `### ${query.id}`,
      "",
      `Surface: ${query.surface}`,
      `Search query: ${query.query}`,
      `Target components: ${query.targetComponents.join(", ")}`,
      "",
      "Patterns to look for:",
      ...query.patternsToLookFor.map((pattern) => `- ${pattern}`)
    );
  }

  return `${lines.join("\n")}\n`;
}

export function runResearchBrief(options: ResearchOptions = {}) {
  const rootDir = options.rootDir ?? process.cwd();
  const date = options.date ?? isoDate();
  const manifest = loadResearchManifest(rootDir);
  const brief = renderResearchBrief(manifest);
  const ledgerTemplate = buildResearchLedgerTemplate(manifest);
  const outDir = options.outDir ?? join(rootDir, "artifacts/ui-motion/research", date);

  if (options.write) {
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, "research-brief.md"), brief);
    writeFileSync(join(outDir, "research-ledger.template.json"), `${JSON.stringify(ledgerTemplate, null, 2)}\n`);
  }

  return { brief, ledgerTemplate, outDir };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const result = runResearchBrief(options);
  console.log(result.brief);
  if (options.write) {
    console.log(`research brief written to ${result.outDir}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown UI motion research error";
    console.error(`ui motion research failed: ${message}`);
    process.exitCode = 1;
  });
}
