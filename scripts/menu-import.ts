import { readFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import {
  applyMenuImport,
  DEFAULT_MENU_IMPORT_REFERENCE,
  executeMenuImport,
  loadMenuImportReferenceFromDatabase,
  type MenuImportDocument,
  type MenuImportExecutionResult
} from "../src/server/menu-import";

type CliOptions = {
  file: string;
  apply: boolean;
  json: boolean;
  restaurantSlug?: string;
};

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    file: "data/menu.sample.json",
    apply: false,
    json: false
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--") {
      continue;
    }
    if (arg === "--file") {
      options.file = argv[index + 1] ?? options.file;
      index += 1;
      continue;
    }
    if (arg === "--restaurant") {
      options.restaurantSlug = argv[index + 1];
      index += 1;
      continue;
    }
    if (arg === "--apply") {
      options.apply = true;
      continue;
    }
    if (arg === "--dry-run") {
      options.apply = false;
      continue;
    }
    if (arg === "--json") {
      options.json = true;
      continue;
    }
    throw new Error(`Unknown argument: ${arg}`);
  }

  return options;
}

function printHumanResult(result: MenuImportExecutionResult, options: CliOptions): void {
  console.log(`menu import file: ${options.file}`);
  console.log(`mode: ${options.apply ? "apply" : "dry-run"}`);
  console.log(`status: ${result.ok ? "pass" : "fail"}`);
  console.log(`categories: ${result.stats.categories}`);
  console.log(`items: ${result.stats.items}`);
  if (result.warnings.length > 0) {
    console.log("warnings:");
    for (const warning of result.warnings) {
      console.log(`- ${warning.code} at ${warning.path}: ${warning.message}`);
    }
  }
  if (result.errors.length > 0) {
    console.log("errors:");
    for (const error of result.errors) {
      console.log(`- ${error.code} at ${error.path}: ${error.message}`);
    }
  }
  if (result.ok && !options.apply) {
    console.log("dry-run complete: no database writes were performed.");
    console.log("to import, rerun with: pnpm run menu:import -- --file <path> --apply");
  }
  if (result.applied) {
    console.log("import applied: menu resources were written to the configured database.");
  }
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const raw = await readFile(options.file, "utf8");
  const document = JSON.parse(raw) as MenuImportDocument;
  if (options.restaurantSlug) {
    document.restaurantSlug = options.restaurantSlug;
  }

  if (!options.apply) {
    const result = await executeMenuImport(document, {
      reference: DEFAULT_MENU_IMPORT_REFERENCE,
      apply: false
    });
    if (options.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      printHumanResult(result, options);
    }
    if (!result.ok) process.exitCode = 1;
    return;
  }

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required for --apply. Dry-run validation does not require a database.");
  }

  const prisma = new PrismaClient();
  try {
    const reference = await loadMenuImportReferenceFromDatabase(prisma, document.restaurantSlug);
    const result = await executeMenuImport(document, {
      reference,
      apply: true,
      write: (plan) => applyMenuImport(prisma, plan)
    });
    if (options.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      printHumanResult(result, options);
    }
    if (!result.ok) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown menu import error";
  console.error(`menu import failed: ${message}`);
  process.exitCode = 1;
});
