import type { ComplianceReviewStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { summarizeMenuReviewByCategory, summarizeMenuReviewTotals } from "@/lib/menu-review-summary";
import { menuChoiceReviewFlags, type MenuChoiceReviewModifier } from "@/lib/menu-choice-review";
import { resolveRestaurantId } from "@/server/services/restaurant.service";

type ReviewFlagInput = {
  isAlcohol: boolean;
  taxRate: { name: string };
  allergens: Array<{ allergen: { code: string } }>;
  tags: Array<{ tag: { code: string } }>;
  modifiers?: Array<{ modifier: MenuChoiceReviewModifier }>;
  complianceReview?: {
    allergenStatus?: ComplianceReviewStatus | "NEEDS_REVIEW";
    dietaryTagStatus?: ComplianceReviewStatus | "NEEDS_REVIEW";
    tvaStatus?: ComplianceReviewStatus | "NEEDS_REVIEW";
  } | null;
};

export type MenuComplianceReviewExportRow = {
  sku: string;
  category: string;
  itemFr: string;
  priceCents: number;
  price: string;
  tva: string;
  alcohol: "yes" | "no";
  allergens: string;
  dietaryTags: string;
  reviewFlags: string;
  allergenStatus: ComplianceReviewStatus | "NEEDS_REVIEW";
  dietaryTagStatus: ComplianceReviewStatus | "NEEDS_REVIEW";
  tvaStatus: ComplianceReviewStatus | "NEEDS_REVIEW";
  reviewDecision: "UNREVIEWED" | "PARTIAL" | "CONFIRMED";
  reviewedByName: string;
  reviewedByEmail: string;
  reviewedByRole: string;
  reviewedAt: string;
  notes: string;
  signOff: string;
};

export type MenuComplianceReviewExportFilter = "all" | "needs-attention" | "unconfirmed" | "confirmed";

export type MenuComplianceBatchConfirmResult = {
  restaurantId: string;
  reviewedByUserId: string;
  reviewedAt: string;
  totalItems: number;
  alreadyConfirmed: number;
  confirmed: number;
  blocked: Array<{
    menuItemId: string;
    sku: string;
    itemFr: string;
    flags: string[];
  }>;
};

const csvHeaders: Array<{ key: keyof MenuComplianceReviewExportRow; label: string }> = [
  { key: "sku", label: "sku" },
  { key: "category", label: "category" },
  { key: "itemFr", label: "fr item" },
  { key: "price", label: "price" },
  { key: "tva", label: "TVA" },
  { key: "alcohol", label: "alcohol" },
  { key: "allergens", label: "allergens" },
  { key: "dietaryTags", label: "dietaryTags" },
  { key: "reviewFlags", label: "review flags" },
  { key: "allergenStatus", label: "allergen status" },
  { key: "dietaryTagStatus", label: "dietary tag status" },
  { key: "tvaStatus", label: "TVA status" },
  { key: "reviewDecision", label: "review decision" },
  { key: "reviewedByName", label: "reviewed by name" },
  { key: "reviewedByEmail", label: "reviewed by email" },
  { key: "reviewedByRole", label: "reviewed by role" },
  { key: "reviewedAt", label: "reviewed at" },
  { key: "notes", label: "notes" },
  { key: "signOff", label: "sign-off record" }
];

export function menuComplianceReviewFlags(input: ReviewFlagInput): string[] {
  const flags: string[] = [];
  const tagCodes = input.tags.map(({ tag }) => tag.code);
  const allergenCodes = input.allergens.map(({ allergen }) => allergen.code);
  const hasAlcoholTag = tagCodes.includes("alcohol");
  const hasMeatOrSeafoodTag = tagCodes.some((tag) => ["beef", "pork", "chicken", "seafood"].includes(tag));

  if (input.allergens.length === 0 && input.complianceReview?.allergenStatus !== "CONFIRMED") flags.push("allergens_to_confirm");
  if (input.tags.length === 0 && input.complianceReview?.dietaryTagStatus !== "CONFIRMED") flags.push("dietary_tags_to_confirm");
  if (input.isAlcohol && input.taxRate.name !== "TVA 20%") flags.push("alcohol_tva_not_20");
  if (!input.isAlcohol && input.taxRate.name === "TVA 20%") flags.push("non_alcohol_tva_20_review");
  if (input.isAlcohol && !hasAlcoholTag) flags.push("alcohol_tag_missing");
  if (!input.isAlcohol && hasAlcoholTag) flags.push("alcohol_tag_without_alcohol_flag");
  if (tagCodes.includes("vegetarian") && hasMeatOrSeafoodTag) flags.push("vegetarian_tag_conflict");
  if (tagCodes.includes("vegan") && (hasMeatOrSeafoodTag || allergenCodes.some((code) => ["milk", "eggs"].includes(code)))) {
    flags.push("vegan_tag_conflict");
  }
  if (tagCodes.includes("halal-friendly") && tagCodes.some((code) => ["pork", "alcohol"].includes(code))) flags.push("halal_friendly_conflict");
  if (tagCodes.includes("gluten-free-friendly") && allergenCodes.includes("gluten")) flags.push("gluten_free_friendly_conflict");
  flags.push(...menuChoiceReviewFlags(input.modifiers?.map(({ modifier }) => modifier)));
  return flags;
}

function translationName(translations: Array<{ locale: string; name: string }>) {
  return translations.find((translation) => translation.locale === "fr")?.name ?? translations[0]?.name ?? "Untitled";
}

function displayPrice(cents: number) {
  return `${(cents / 100).toFixed(2)} EUR`;
}

function csvCell(value: unknown): string {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function htmlCell(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function reviewDecision(row: {
  allergenStatus: ComplianceReviewStatus | "NEEDS_REVIEW";
  dietaryTagStatus: ComplianceReviewStatus | "NEEDS_REVIEW";
  tvaStatus: ComplianceReviewStatus | "NEEDS_REVIEW";
  reviewedAt: string;
}): MenuComplianceReviewExportRow["reviewDecision"] {
  if (!row.reviewedAt) return "UNREVIEWED";
  if (row.allergenStatus === "CONFIRMED" && row.dietaryTagStatus === "CONFIRMED" && row.tvaStatus === "CONFIRMED") return "CONFIRMED";
  return "PARTIAL";
}

export function isMenuComplianceReviewRowNeedsAttention(row: MenuComplianceReviewExportRow): boolean {
  return row.reviewFlags !== "ready_for_restaurant_confirmation";
}

export function filterMenuComplianceReviewExportRows(
  rows: MenuComplianceReviewExportRow[],
  filter: MenuComplianceReviewExportFilter
): MenuComplianceReviewExportRow[] {
  if (filter === "needs-attention") return rows.filter(isMenuComplianceReviewRowNeedsAttention);
  if (filter === "unconfirmed") return rows.filter((row) => row.reviewDecision !== "CONFIRMED");
  if (filter === "confirmed") return rows.filter((row) => row.reviewDecision === "CONFIRMED");
  return rows;
}

export async function listMenuComplianceReviewExportRows(input: {
  restaurantId?: string | null;
  restaurantSlug?: string | null;
}): Promise<MenuComplianceReviewExportRow[]> {
  const restaurantId = await resolveRestaurantId(input);
  const items = await db.menuItem.findMany({
    where: { restaurantId },
    include: {
      category: { include: { translations: true } },
      taxRate: true,
      translations: true,
      allergens: { include: { allergen: true } },
      tags: { include: { tag: true } },
      modifiers: { include: { modifier: { include: { options: { orderBy: { sortOrder: "asc" } } } } } },
      complianceReview: {
        include: {
          reviewedBy: {
            select: { name: true, email: true, role: true }
          }
        }
      }
    },
    orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }, { sku: "asc" }]
  });

  return items.map((item) => {
    const allergenStatus = item.complianceReview?.allergenStatus ?? "NEEDS_REVIEW";
    const dietaryTagStatus = item.complianceReview?.dietaryTagStatus ?? "NEEDS_REVIEW";
    const tvaStatus = item.complianceReview?.tvaStatus ?? "NEEDS_REVIEW";
    const reviewedAt = item.complianceReview?.reviewedAt?.toISOString() ?? "";
    const reviewedByName = item.complianceReview?.reviewedBy?.name ?? "";
    const decision = reviewDecision({ allergenStatus, dietaryTagStatus, tvaStatus, reviewedAt });
    const signOff = decision === "CONFIRMED" ? `Confirmed by ${reviewedByName || "unknown"} at ${reviewedAt}` : "";

    return {
      sku: item.sku ?? "",
      category: translationName(item.category.translations),
      itemFr: translationName(item.translations),
      priceCents: item.basePriceCents,
      price: displayPrice(item.basePriceCents),
      tva: item.taxRate.name,
      alcohol: item.isAlcohol ? "yes" : "no",
      allergens:
        item.allergens.length > 0
          ? item.allergens.map(({ allergen }) => `${allergen.code} (${allergen.nameFr})`).join(", ")
          : allergenStatus === "CONFIRMED"
            ? "NONE CONFIRMED"
            : "TO CONFIRM",
      dietaryTags:
        item.tags.length > 0
          ? item.tags.map(({ tag }) => `${tag.code} (${tag.nameFr})`).join(", ")
          : dietaryTagStatus === "CONFIRMED"
            ? "NONE CONFIRMED"
            : "TO CONFIRM",
      reviewFlags: menuComplianceReviewFlags(item).join(", ") || "ready_for_restaurant_confirmation",
      allergenStatus,
      dietaryTagStatus,
      tvaStatus,
      reviewDecision: decision,
      reviewedByName,
      reviewedByEmail: item.complianceReview?.reviewedBy?.email ?? "",
      reviewedByRole: item.complianceReview?.reviewedBy?.role ?? "",
      reviewedAt,
      notes: item.complianceReview?.notes ?? "",
      signOff
    };
  });
}

export function menuComplianceReviewExportRowsToCsv(rows: MenuComplianceReviewExportRow[]): string {
  return [
    csvHeaders.map((header) => csvCell(header.label)).join(","),
    ...rows.map((row) => csvHeaders.map((header) => csvCell(row[header.key])).join(","))
  ].join("\n") + "\n";
}

export async function batchConfirmSafeMenuComplianceReviews(input: {
  restaurantId?: string | null;
  restaurantSlug?: string | null;
  reviewedByUserId: string;
  notes?: string | null;
}): Promise<MenuComplianceBatchConfirmResult> {
  const restaurantId = await resolveRestaurantId(input);
  const items = await db.menuItem.findMany({
    where: { restaurantId },
    include: {
      taxRate: true,
      translations: true,
      allergens: { include: { allergen: true } },
      tags: { include: { tag: true } },
      modifiers: { include: { modifier: { include: { options: { orderBy: { sortOrder: "asc" } } } } } },
      complianceReview: true
    },
    orderBy: [{ sortOrder: "asc" }, { sku: "asc" }]
  });
  const reviewedAt = new Date();
  const confirmation = {
    allergenStatus: "CONFIRMED" as const,
    dietaryTagStatus: "CONFIRMED" as const,
    tvaStatus: "CONFIRMED" as const
  };
  const notes =
    input.notes?.trim() ||
    "Batch confirmed by restaurant review: no structured allergen, dietary tag, TVA, set-menu, or alcohol conflicts remained.";
  const confirmedCandidates: typeof items = [];
  const blocked: MenuComplianceBatchConfirmResult["blocked"] = [];
  let alreadyConfirmed = 0;

  for (const item of items) {
    const alreadyFullyConfirmed =
      item.complianceReview?.allergenStatus === "CONFIRMED" &&
      item.complianceReview?.dietaryTagStatus === "CONFIRMED" &&
      item.complianceReview?.tvaStatus === "CONFIRMED";
    if (alreadyFullyConfirmed) {
      alreadyConfirmed += 1;
      continue;
    }

    const flags = menuComplianceReviewFlags({ ...item, complianceReview: confirmation });
    if (flags.length > 0) {
      blocked.push({
        menuItemId: item.id,
        sku: item.sku ?? "",
        itemFr: translationName(item.translations),
        flags
      });
      continue;
    }
    confirmedCandidates.push(item);
  }

  if (confirmedCandidates.length > 0) {
    await db.$transaction(async (tx) => {
      const confirmedReviews: Array<{
        reviewId: string;
        menuItemId: string;
        sku: string;
        itemFr: string;
      }> = [];
      for (const item of confirmedCandidates) {
        const review = await tx.menuItemComplianceReview.upsert({
          where: { menuItemId: item.id },
          create: {
            restaurantId,
            menuItemId: item.id,
            ...confirmation,
            notes,
            reviewedByUserId: input.reviewedByUserId,
            reviewedAt
          },
          update: {
            ...confirmation,
            notes,
            reviewedByUserId: input.reviewedByUserId,
            reviewedAt
          }
        });
        confirmedReviews.push({
          reviewId: review.id,
          menuItemId: item.id,
          sku: item.sku ?? "",
          itemFr: translationName(item.translations)
        });
      }
      await tx.auditLog.create({
        data: {
          restaurantId,
          userId: input.reviewedByUserId,
          action: "menu_item.compliance_review.batch_confirm",
          entityType: "MenuComplianceReviewBatch",
          entityId: restaurantId,
          metadata: {
            kind: "menu_compliance_batch_confirm",
            reviewedAt: reviewedAt.toISOString(),
            totalItems: items.length,
            alreadyConfirmed,
            confirmed: confirmedReviews.length,
            blockedCount: blocked.length,
            notes,
            statuses: confirmation,
            confirmedMenuItemIds: confirmedReviews.map((item) => item.menuItemId),
            confirmedSample: confirmedReviews.slice(0, 10),
            blockedSample: blocked.slice(0, 10)
          }
        }
      });
    });
  } else if (blocked.length > 0 || alreadyConfirmed > 0 || items.length > 0) {
    await db.auditLog.create({
      data: {
        restaurantId,
        userId: input.reviewedByUserId,
        action: "menu_item.compliance_review.batch_confirm",
        entityType: "MenuComplianceReviewBatch",
        entityId: restaurantId,
        metadata: {
          kind: "menu_compliance_batch_confirm",
          reviewedAt: reviewedAt.toISOString(),
          totalItems: items.length,
          alreadyConfirmed,
          confirmed: 0,
          blockedCount: blocked.length,
          notes,
          statuses: confirmation,
          confirmedMenuItemIds: [],
          confirmedSample: [],
          blockedSample: blocked.slice(0, 10)
        }
      }
    });
  }

  return {
    restaurantId,
    reviewedByUserId: input.reviewedByUserId,
    reviewedAt: reviewedAt.toISOString(),
    totalItems: items.length,
    alreadyConfirmed,
    confirmed: confirmedCandidates.length,
    blocked
  };
}

export function menuComplianceReviewCategorySummaryRowsToCsv(rows: MenuComplianceReviewExportRow[]): string {
  const headers = [
    "category",
    "items",
    "pending",
    "rejected",
    "confirmed",
    "needs attention",
    "allergen open",
    "dietary tag open",
    "TVA open",
    "set-menu issues"
  ];
  const summaries = summarizeMenuReviewByCategory(rows);
  const totals = summarizeMenuReviewTotals(rows);
  const csvRows = [
    ...summaries.map((summary) => [
      summary.category,
      summary.total,
      summary.pending,
      summary.rejected,
      summary.confirmed,
      summary.needsAttention,
      summary.allergenOpen,
      summary.dietaryTagOpen,
      summary.tvaOpen,
      summary.choiceIssues
    ]),
    [
      "TOTAL",
      totals.total,
      totals.pending,
      totals.rejected,
      totals.confirmed,
      totals.needsAttention,
      totals.allergenOpen,
      totals.dietaryTagOpen,
      totals.tvaOpen,
      totals.choiceIssues
    ]
  ];
  return [headers.map(csvCell).join(","), ...csvRows.map((row) => row.map(csvCell).join(","))].join("\n") + "\n";
}

export function menuComplianceReviewExportRowsToHtml(
  rows: MenuComplianceReviewExportRow[],
  input: { restaurantSlug: string; filter: MenuComplianceReviewExportFilter; generatedAt: string }
): string {
  const needsAttentionCount = rows.filter(isMenuComplianceReviewRowNeedsAttention).length;
  const confirmedCount = rows.filter((row) => row.reviewDecision === "CONFIRMED").length;
  return [
    "<!doctype html>",
    '<html lang="fr">',
    "<head>",
    '  <meta charset="utf-8" />',
    "  <title>Menu compliance review print package</title>",
    "  <style>",
    "    body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; margin: 24px; color: #1f2933; }",
    "    h1 { font-size: 24px; margin-bottom: 6px; }",
    "    .meta { color: #52616b; margin-bottom: 16px; }",
    "    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; margin: 16px 0; }",
    "    .summary div { border: 1px solid #ddd; padding: 10px; border-radius: 6px; }",
    "    table { width: 100%; border-collapse: collapse; font-size: 11px; }",
    "    th, td { border: 1px solid #ddd; padding: 6px; vertical-align: top; text-align: left; }",
    "    th { background: #f4f1ea; }",
    "    .flag { color: #991b1b; font-weight: 700; }",
    "    .confirmed { color: #166534; font-weight: 700; }",
    "    @media print { body { margin: 10mm; } .no-print { display: none; } table { font-size: 9px; } }",
    "  </style>",
    "</head>",
    "<body>",
    '  <button class="no-print" onclick="window.print()">Print</button>',
    "  <h1>Menu compliance review print package</h1>",
    `  <p class="meta">Restaurant: ${htmlCell(input.restaurantSlug)} | Filter: ${htmlCell(input.filter)} | Generated: ${htmlCell(input.generatedAt)}</p>`,
    "  <p>This document is for restaurant confirmation of allergens, dietary tags, and TVA. It is not legal, accounting, or allergen advice.</p>",
    '  <section class="summary">',
    `    <div><strong>Rows in this package</strong><br />${rows.length}</div>`,
    `    <div><strong>Needs attention</strong><br />${needsAttentionCount}</div>`,
    `    <div><strong>Confirmed</strong><br />${confirmedCount}</div>`,
    "  </section>",
    "  <table>",
    `    <thead><tr>${csvHeaders.map((header) => `<th>${htmlCell(header.label)}</th>`).join("")}</tr></thead>`,
    "    <tbody>",
    ...rows.map(
      (row) =>
        `      <tr>${csvHeaders
          .map((header) => {
            const value = row[header.key];
            const className =
              header.key === "reviewFlags" && row.reviewFlags !== "ready_for_restaurant_confirmation"
                ? ' class="flag"'
                : header.key === "reviewDecision" && row.reviewDecision === "CONFIRMED"
                  ? ' class="confirmed"'
                  : "";
            return `<td${className}>${htmlCell(value)}</td>`;
          })
          .join("")}</tr>`
    ),
    "    </tbody>",
    "  </table>",
    "</body>",
    "</html>",
    ""
  ].join("\n");
}
