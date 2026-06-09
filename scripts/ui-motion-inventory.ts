import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { pathToFileURL } from "node:url";

type InventoryOptions = {
  rootDir?: string;
  write?: boolean;
  outPath?: string;
};

type ComponentInventory = {
  path: string;
  surface: string;
  clientComponent: boolean;
  usesState: boolean;
  usesEffect: boolean;
  classNames: string[];
};

type CssMotionRule = {
  path: string;
  line: number;
  kind: string;
  text: string;
};

function parseArgs(argv: string[]) {
  const options: InventoryOptions = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = argv[index + 1];
    if (arg === "--write") options.write = true;
    if (arg === "--root" && next) {
      options.rootDir = next;
      index += 1;
    }
    if (arg === "--out" && next) {
      options.outPath = next;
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
    if (entry === "node_modules" || entry === ".next" || entry === "__tests__") continue;
    if (statSync(fullPath).isDirectory()) {
      files.push(...listFiles(rootDir, relativePath, predicate));
    } else if (predicate(relativePath)) {
      files.push(relativePath);
    }
  }
  return files.sort();
}

function surfaceFromPath(path: string) {
  if (path.includes("/admin/")) return "admin";
  if (path.includes("/staff/")) return "staff";
  if (path.includes("/kitchen/")) return "kitchen";
  if (path.includes("/menu/")) return "guest-menu";
  if (path.includes("/cart/")) return "cart";
  if (path.includes("/orders/") || path.includes("/order/")) return "order-status";
  if (path.includes("/auth/")) return "auth";
  if (path.includes("/layout/")) return "layout";
  return "app";
}

function classNamesFromSource(source: string) {
  const names = new Set<string>();
  const patterns = [/className="([^"]+)"/g, /className='([^']+)'/g];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      for (const className of match[1].split(/\s+/)) {
        if (className && /^[a-z0-9_-]+$/i.test(className)) names.add(className);
      }
    }
  }
  return [...names].sort();
}

function componentInventory(rootDir: string): ComponentInventory[] {
  const files = [
    ...listFiles(rootDir, "src/components", (path) => path.endsWith(".tsx")),
    ...listFiles(rootDir, "src/app", (path) => path.endsWith(".tsx"))
  ];

  return files.map((path) => {
    const source = readFileSync(join(rootDir, path), "utf8");
    return {
      path,
      surface: surfaceFromPath(path),
      clientComponent: source.includes('"use client"') || source.includes("'use client'"),
      usesState: /\buseState\b/.test(source),
      usesEffect: /\buseEffect\b/.test(source),
      classNames: classNamesFromSource(source)
    };
  });
}

function motionKind(line: string) {
  if (/@keyframes/.test(line)) return "keyframes";
  if (/\banimation\b|animation-/.test(line)) return "animation";
  if (/\btransition\b|transition-/.test(line)) return "transition";
  if (/scroll-behavior:\s*smooth/.test(line)) return "smooth-scroll";
  if (/\btransform\s*:/.test(line) && !/text-transform/.test(line)) return "transform";
  return "other";
}

function cssMotionRules(rootDir: string): CssMotionRule[] {
  const files = listFiles(rootDir, "src", (path) => path.endsWith(".css"));
  const rules: CssMotionRule[] = [];
  for (const path of files) {
    const lines = readFileSync(join(rootDir, path), "utf8").split(/\r?\n/);
    lines.forEach((line, index) => {
      if (/@keyframes|\banimation\b|animation-|\btransition\b|transition-|scroll-behavior:\s*smooth|\btransform\s*:/.test(line) && !/text-transform/.test(line)) {
        rules.push({ path, line: index + 1, kind: motionKind(line), text: line.trim() });
      }
    });
  }
  return rules;
}

function countBySurface(components: ComponentInventory[]) {
  return components.reduce<Record<string, number>>((counts, component) => {
    counts[component.surface] = (counts[component.surface] ?? 0) + 1;
    return counts;
  }, {});
}

export function buildUiMotionInventory(options: InventoryOptions = {}) {
  const rootDir = options.rootDir ?? process.cwd();
  const components = componentInventory(rootDir);
  const cssMotion = cssMotionRules(rootDir);
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    components,
    cssMotion,
    surfaces: countBySurface(components),
    recommendedResearchQueryIds: ["guest-menu-mobile", "order-status", "ops-boards", "admin-crud", "motion-accessibility"]
  };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const inventory = buildUiMotionInventory(options);
  const output = `${JSON.stringify(inventory, null, 2)}\n`;
  if (options.write) {
    const outPath = options.outPath ?? "artifacts/ui-motion/inventory.json";
    const rootDir = options.rootDir ?? process.cwd();
    mkdirSync(dirname(join(rootDir, outPath)), { recursive: true });
    writeFileSync(join(rootDir, outPath), output);
    console.log(`ui motion inventory written to ${outPath}`);
  } else {
    console.log(output);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown UI motion inventory error";
    console.error(`ui motion inventory failed: ${message}`);
    process.exitCode = 1;
  });
}
