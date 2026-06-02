import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { PrismaClient, type ComplianceReviewStatus, type Prisma } from "@prisma/client";
import { menuComplianceReviewFlags } from "../src/server/services/menu-compliance-review.service";

type CliOptions = {
  file: string;
  restaurantSlug: string;
  reviewerEmail: string;
  apply: boolean;
  json: boolean;
};

export type DecisionRow = Record<string, string>;

type RowResult = {
  sku: string;
  status: "applied" | "ready" | "blocked" | "skipped";
  messages: string[];
};

const requiredHeaders = [
  "sku",
  "current allergens",
  "current dietary tags",
  "current TVA",
  "kitchen allergen status",
  "kitchen corrected allergens",
  "kitchen dietary status",
  "kitchen corrected dietary tags",
  "accounting TVA status",
  "accounting corrected TVA",
  "price decision",
  "reviewer name",
  "reviewer role",
  "source notes"
];

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    file: "docs/product/AU_GASCON_HUMAN_DECISION_INPUT.csv",
    restaurantSlug: "au-gascon",
    reviewerEmail: "au-owner@example.invalid",
    apply: false,
    json: false
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--") continue;
    if (arg === "--file") {
      options.file = argv[index + 1] ?? options.file;
      index += 1;
      continue;
    }
    if (arg === "--restaurant") {
      options.restaurantSlug = argv[index + 1] ?? options.restaurantSlug;
      index += 1;
      continue;
    }
    if (arg === "--reviewer-email") {
      options.reviewerEmail = argv[index + 1] ?? options.reviewerEmail;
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

function parseCsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    const next = input[index + 1];
    if (quoted) {
      if (char === '"' && next === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
      continue;
    }
    if (char === ",") {
      row.push(cell);
      cell = "";
      continue;
    }
    if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    if (char !== "\r") cell += char;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export function rowsFromCsv(input: string): DecisionRow[] {
  const rows = parseCsv(input.trimEnd());
  const headers = rows[0] ?? [];
  const missing = requiredHeaders.filter((header) => !headers.includes(header));
  if (missing.length > 0) throw new Error(`Decision CSV is missing required header(s): ${missing.join(", ")}`);
  return rows.slice(1).map((row) =>
    Object.fromEntries(headers.map((header, index) => [header, row[index]?.trim() ?? ""]))
  );
}

function parseStatus(value: string): ComplianceReviewStatus | null {
  const normalized = value.trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (normalized === "CONFIRMED") return "CONFIRMED";
  if (normalized === "REJECTED") return "REJECTED";
  if (normalized === "NEEDS_REVIEW" || normalized === "NEEDS REVIEW") return "NEEDS_REVIEW";
  return null;
}

function splitCodes(value: string): string[] {
  const normalized = value.trim();
  if (!normalized || /^to confirm$/i.test(normalized)) return [];
  if (/^(none|none confirmed|no allergens|aucun|n\/a)$/i.test(normalized)) return [];
  return normalized
    .split(/[;,]/)
    .map((code) => code.trim())
    .filter(Boolean)
    .sort();
}

function sameCodes(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function normalizedPrice(value: string): string {
  return value.trim().replace("EUR", "").replace("€", "").replace(",", ".").trim();
}

function isNeedsReviewText(value: string): boolean {
  return value.trim().toUpperCase().replace(/[\s-]+/g, "_") === "NEEDS_REVIEW";
}

function isTechnicalPlaceholder(row: DecisionRow): boolean {
  return /pending restaurant reviewers/i.test(row["reviewer name"]) || /technical placeholder/i.test(row["source notes"]);
}

export function validateDecisionRow(row: DecisionRow): {
  statuses?: { allergenStatus: ComplianceReviewStatus; dietaryTagStatus: ComplianceReviewStatus; tvaStatus: ComplianceReviewStatus };
  messages: string[];
} {
  const messages: string[] = [];
  const allergenStatus = parseStatus(row["kitchen allergen status"]);
  const dietaryTagStatus = parseStatus(row["kitchen dietary status"]);
  const tvaStatus = parseStatus(row["accounting TVA status"]);
  const anyStatus = Boolean(row["kitchen allergen status"] || row["kitchen dietary status"] || row["accounting TVA status"]);

  if (!anyStatus) return { messages: ["no human review statuses filled"] };
  if (!allergenStatus) messages.push("kitchen allergen status must be CONFIRMED, REJECTED, or NEEDS_REVIEW");
  if (!dietaryTagStatus) messages.push("kitchen dietary status must be CONFIRMED, REJECTED, or NEEDS_REVIEW");
  if (!tvaStatus) messages.push("accounting TVA status must be CONFIRMED, REJECTED, or NEEDS_REVIEW");
  if (allergenStatus && allergenStatus !== "CONFIRMED") messages.push("kitchen allergen status must be CONFIRMED before CSV apply");
  if (dietaryTagStatus && dietaryTagStatus !== "CONFIRMED") messages.push("kitchen dietary status must be CONFIRMED before CSV apply");
  if (tvaStatus && tvaStatus !== "CONFIRMED") messages.push("accounting TVA status must be CONFIRMED before CSV apply");
  if (!row["reviewer name"]) messages.push("reviewer name is required");
  if (!row["reviewer role"]) messages.push("reviewer role is required");
  if (!row["source notes"]) messages.push("source notes are required");
  if (isTechnicalPlaceholder(row)) messages.push("technical placeholder rows must be replaced with restaurant reviewer source before apply");

  const currentAllergens = splitCodes(row["current allergens"]);
  const correctedAllergens = splitCodes(row["kitchen corrected allergens"]);
  if (allergenStatus === "CONFIRMED" && row["current allergens"].toUpperCase() === "TO CONFIRM" && !row["kitchen corrected allergens"]) {
    messages.push("missing allergens require explicit 'none' or corrected allergen codes");
  }
  if (row["kitchen corrected allergens"] && !sameCodes(currentAllergens, correctedAllergens)) {
    messages.push("corrected allergens differ from current structured data; update menu item allergens first");
  }

  const currentTags = splitCodes(row["current dietary tags"]);
  const correctedTags = splitCodes(row["kitchen corrected dietary tags"]);
  if (dietaryTagStatus === "CONFIRMED" && row["current dietary tags"].toUpperCase() === "TO CONFIRM" && !row["kitchen corrected dietary tags"]) {
    messages.push("missing dietary tags require explicit 'none' or corrected dietary tag codes");
  }
  if (row["kitchen corrected dietary tags"] && !sameCodes(currentTags, correctedTags)) {
    messages.push("corrected dietary tags differ from current structured data; update menu item dietary tags first");
  }

  const correctedTva = row["accounting corrected TVA"];
  if (correctedTva && correctedTva !== row["current TVA"]) {
    messages.push("corrected TVA differs from current structured data; update menu item tax rate first");
  }

  const priceDecision = row["price decision"];
  if (priceDecision && isNeedsReviewText(priceDecision)) {
    messages.push("price decision still needs accounting review");
  } else if (priceDecision && !/^(current accepted|accepted|ok|same)$/i.test(priceDecision) && normalizedPrice(priceDecision) !== normalizedPrice(row["current price"])) {
    messages.push("price decision differs from current price; update menu item price first");
  }

  if (messages.length > 0 || !allergenStatus || !dietaryTagStatus || !tvaStatus) return { messages };
  return { statuses: { allergenStatus, dietaryTagStatus, tvaStatus }, messages };
}

function notesForRow(row: DecisionRow): string {
  return [
    `Human decision input by ${row["reviewer name"]} (${row["reviewer role"]}).`,
    row["source notes"] ? `Source notes: ${row["source notes"]}` : "",
    row["owner translation decision"] ? `Translation decision: ${row["owner translation decision"]}` : "",
    row["modeling decision"] ? `Modeling decision: ${row["modeling decision"]}` : "",
    row["price decision"] ? `Price decision: ${row["price decision"]}` : ""
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 2000);
}

function printHumanResult(input: {
  file: string;
  apply: boolean;
  totalRows: number;
  results: RowResult[];
}): void {
  const counts = input.results.reduce<Record<string, number>>((acc, result) => {
    acc[result.status] = (acc[result.status] ?? 0) + 1;
    return acc;
  }, {});
  console.log(`decision file: ${input.file}`);
  console.log(`mode: ${input.apply ? "apply" : "dry-run"}`);
  console.log(`rows: ${input.totalRows}`);
  console.log(`ready: ${counts.ready ?? 0}`);
  console.log(`applied: ${counts.applied ?? 0}`);
  console.log(`blocked: ${counts.blocked ?? 0}`);
  console.log(`skipped: ${counts.skipped ?? 0}`);
  const blocked = input.results.filter((result) => result.status === "blocked").slice(0, 20);
  if (blocked.length > 0) {
    console.log("blocked sample:");
    for (const result of blocked) {
      console.log(`- ${result.sku}: ${result.messages.join("; ")}`);
    }
  }
  if (!input.apply) {
    console.log("dry-run complete: no database writes were performed.");
    console.log("to apply completed rows, rerun with --apply against a reviewed database.");
  }
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required to validate or apply decision rows.");

  const rows = rowsFromCsv(await readFile(options.file, "utf8"));
  const prisma = new PrismaClient();
  try {
    const restaurant = await prisma.restaurant.findUnique({ where: { slug: options.restaurantSlug } });
    if (!restaurant) throw new Error(`Restaurant not found: ${options.restaurantSlug}`);
    const reviewer = await prisma.user.findUnique({ where: { email: options.reviewerEmail } });
    if (!reviewer || reviewer.restaurantId !== restaurant.id) {
      throw new Error(`Reviewer user ${options.reviewerEmail} was not found for ${options.restaurantSlug}`);
    }

    const skuRows = rows.filter((row) => row.sku);
    const menuItems = await prisma.menuItem.findMany({
      where: { restaurantId: restaurant.id, sku: { in: skuRows.map((row) => row.sku) } },
      include: {
        complianceReview: true,
        taxRate: true,
        allergens: { include: { allergen: true } },
        tags: { include: { tag: true } },
        modifiers: { include: { modifier: { include: { options: { orderBy: { sortOrder: "asc" } } } } } }
      }
    });
    const itemBySku = new Map(menuItems.map((item) => [item.sku, item]));
    const results: RowResult[] = [];

    for (const row of skuRows) {
      const item = itemBySku.get(row.sku);
      if (!item) {
        results.push({ sku: row.sku, status: "blocked", messages: ["SKU not found in restaurant database"] });
        continue;
      }
      const validation = validateDecisionRow(row);
      if (!validation.statuses) {
        results.push({
          sku: row.sku,
          status: validation.messages.includes("no human review statuses filled") ? "skipped" : "blocked",
          messages: validation.messages
        });
        continue;
      }

      const nextReview = {
        allergenStatus: validation.statuses.allergenStatus,
        dietaryTagStatus: validation.statuses.dietaryTagStatus,
        tvaStatus: validation.statuses.tvaStatus
      };
      const fullyConfirmed =
        nextReview.allergenStatus === "CONFIRMED" &&
        nextReview.dietaryTagStatus === "CONFIRMED" &&
        nextReview.tvaStatus === "CONFIRMED";
      const flags = menuComplianceReviewFlags({ ...item, complianceReview: nextReview });
      if (fullyConfirmed && flags.length > 0) {
        results.push({
          sku: row.sku,
          status: "blocked",
          messages: [`structured flags remain: ${flags.join(", ")}`]
        });
        continue;
      }

      if (!options.apply) {
        results.push({ sku: row.sku, status: "ready", messages: [] });
        continue;
      }

      const now = new Date();
      const before = item.complianceReview
        ? {
            allergenStatus: item.complianceReview.allergenStatus,
            dietaryTagStatus: item.complianceReview.dietaryTagStatus,
            tvaStatus: item.complianceReview.tvaStatus,
            notes: item.complianceReview.notes
          }
        : null;
      const review = await prisma.menuItemComplianceReview.upsert({
        where: { menuItemId: item.id },
        create: {
          restaurantId: restaurant.id,
          menuItemId: item.id,
          ...nextReview,
          notes: notesForRow(row),
          reviewedByUserId: reviewer.id,
          reviewedAt: now
        },
        update: {
          ...nextReview,
          notes: notesForRow(row),
          reviewedByUserId: reviewer.id,
          reviewedAt: now
        }
      });
      await prisma.auditLog.create({
        data: {
          restaurantId: restaurant.id,
          userId: reviewer.id,
          action: "menu_item.compliance_review.csv_apply",
          entityType: "MenuItemComplianceReview",
          entityId: review.id,
          metadata: {
            menuItemId: item.id,
            sku: row.sku,
            before,
            after: {
              allergenStatus: review.allergenStatus,
              dietaryTagStatus: review.dietaryTagStatus,
              tvaStatus: review.tvaStatus,
              notes: review.notes
            },
            decisionSource: options.file
          } satisfies Prisma.InputJsonObject
        }
      });
      results.push({ sku: row.sku, status: "applied", messages: [] });
    }

    if (options.json) {
      console.log(JSON.stringify({ file: options.file, apply: options.apply, totalRows: skuRows.length, results }, null, 2));
    } else {
      printHumanResult({ file: options.file, apply: options.apply, totalRows: skuRows.length, results });
    }
    if (results.some((result) => result.status === "blocked")) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown Au Gascon decision apply error";
    console.error(`decision apply failed: ${message}`);
    process.exitCode = 1;
  });
}
