import { db } from "@/lib/db";
import type { MenuChoiceReviewModifier } from "@/lib/menu-choice-review";
import { menuComplianceReviewFlags } from "@/server/services/menu-compliance-review.service";
import { DomainError } from "@/server/services/order.service";
import { resolveRestaurantId } from "@/server/services/restaurant.service";

export type MenuPublishGateIssue = {
  menuItemId: string;
  sku: string;
  category: string;
  itemFr: string;
  code: string;
  severity: "blocker" | "warning";
  message: string;
};

export type MenuPublishGateSummary = {
  restaurantId: string;
  restaurantSlug: string;
  generatedAt: string;
  publishable: boolean;
  totalItems: number;
  activeItems: number;
  inactiveItems: number;
  soldOutItems: number;
  confirmedItems: number;
  pendingItems: number;
  rejectedItems: number;
  missingTranslationItems: number;
  priceIssueItems: number;
  needsAttentionItems: number;
  issues: MenuPublishGateIssue[];
};

export type MenuPublishGateItemIssueSummary = {
  menuItemId: string;
  sku: string;
  category: string;
  itemFr: string;
  blockerCount: number;
  blockerCodes: string[];
  messages: string[];
};

const issueCsvHeaders: Array<{ key: keyof MenuPublishGateIssue; label: string }> = [
  { key: "category", label: "category" },
  { key: "itemFr", label: "item fr" },
  { key: "sku", label: "sku" },
  { key: "code", label: "blocker code" },
  { key: "severity", label: "severity" },
  { key: "message", label: "message" },
  { key: "menuItemId", label: "menu item id" }
];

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

type GateItem = {
  id: string;
  sku: string | null;
  basePriceCents: number;
  isActive: boolean;
  isSoldOut: boolean;
  isAlcohol: boolean;
  category: { translations: Array<{ locale: string; name: string }> };
  taxRate: { name: string };
  translations: Array<{ locale: string; name: string }>;
  allergens: Array<{ allergen: { code: string } }>;
  tags: Array<{ tag: { code: string } }>;
  modifiers: Array<{ modifier: MenuChoiceReviewModifier }>;
  complianceReview: {
    allergenStatus: "NEEDS_REVIEW" | "CONFIRMED" | "REJECTED";
    dietaryTagStatus: "NEEDS_REVIEW" | "CONFIRMED" | "REJECTED";
    tvaStatus: "NEEDS_REVIEW" | "CONFIRMED" | "REJECTED";
  } | null;
};

function translationName(translations: Array<{ locale: string; name: string }>) {
  return translations.find((translation) => translation.locale === "fr")?.name ?? translations[0]?.name ?? "Untitled";
}

function hasAllSupportedTranslations(item: GateItem, supportedLocales: string[]) {
  const itemLocales = new Set(item.translations.map((translation) => translation.locale));
  return supportedLocales.every((locale) => itemLocales.has(locale));
}

function isFullyConfirmed(item: GateItem) {
  return (
    item.complianceReview?.allergenStatus === "CONFIRMED" &&
    item.complianceReview.dietaryTagStatus === "CONFIRMED" &&
    item.complianceReview.tvaStatus === "CONFIRMED"
  );
}

function isRejected(item: GateItem) {
  return [item.complianceReview?.allergenStatus, item.complianceReview?.dietaryTagStatus, item.complianceReview?.tvaStatus].includes("REJECTED");
}

function issueBase(item: GateItem) {
  return {
    menuItemId: item.id,
    sku: item.sku ?? "",
    category: translationName(item.category.translations),
    itemFr: translationName(item.translations)
  };
}

export function shouldEnforceMenuPublishGate() {
  const override = process.env.SMART_MENU_ENFORCE_MENU_REVIEW;
  if (override === "true") return true;
  if (override === "false") return false;
  return process.env.NODE_ENV === "production";
}

export function menuPublishGateIssuesToCsv(summary: MenuPublishGateSummary): string {
  const rows = [
    issueCsvHeaders.map((header) => csvCell(header.label)).join(","),
    ...summary.issues.map((issue) => issueCsvHeaders.map((header) => csvCell(issue[header.key])).join(","))
  ];
  return `${rows.join("\n")}\n`;
}

export function groupMenuPublishGateIssuesByItem(summary: MenuPublishGateSummary): MenuPublishGateItemIssueSummary[] {
  const grouped = new Map<string, MenuPublishGateItemIssueSummary>();
  for (const issue of summary.issues) {
    const current =
      grouped.get(issue.menuItemId) ??
      {
        menuItemId: issue.menuItemId,
        sku: issue.sku,
        category: issue.category,
        itemFr: issue.itemFr,
        blockerCount: 0,
        blockerCodes: [],
        messages: []
      };
    current.blockerCount += 1;
    if (!current.blockerCodes.includes(issue.code)) current.blockerCodes.push(issue.code);
    if (!current.messages.includes(issue.message)) current.messages.push(issue.message);
    grouped.set(issue.menuItemId, current);
  }
  return Array.from(grouped.values())
    .map((item) => ({
      ...item,
      blockerCodes: item.blockerCodes.sort(),
      messages: item.messages.sort()
    }))
    .sort((left, right) => right.blockerCount - left.blockerCount || left.category.localeCompare(right.category) || left.itemFr.localeCompare(right.itemFr));
}

export function menuPublishGateItemSummaryToCsv(summary: MenuPublishGateSummary): string {
  const headers = ["category", "item fr", "sku", "blocker count", "blocker codes", "messages", "menu item id"];
  const rows = [
    headers.map(csvCell).join(","),
    ...groupMenuPublishGateIssuesByItem(summary).map((item) =>
      [
        item.category,
        item.itemFr,
        item.sku,
        item.blockerCount,
        item.blockerCodes.join("; "),
        item.messages.join("; "),
        item.menuItemId
      ]
        .map(csvCell)
        .join(",")
    )
  ];
  return `${rows.join("\n")}\n`;
}

export function menuPublishGateIssuesToHtml(summary: MenuPublishGateSummary): string {
  const rows = summary.issues
    .map(
      (issue) => `<tr>
        <td>${htmlCell(issue.category)}</td>
        <td><strong>${htmlCell(issue.itemFr)}</strong><br><small>${htmlCell(issue.sku)}</small></td>
        <td>${htmlCell(issue.code)}</td>
        <td>${htmlCell(issue.severity)}</td>
        <td>${htmlCell(issue.message)}</td>
        <td class="signoff"></td>
      </tr>`
    )
    .join("\n");
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>Menu publish gate blockers - ${htmlCell(summary.restaurantSlug)}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 24px; color: #1f2933; }
    h1 { margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 12px; }
    th, td { border: 1px solid #d0d5dd; padding: 8px; vertical-align: top; text-align: left; }
    th { background: #f2f4f7; }
    .meta { color: #667085; }
    .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 16px 0; }
    .summary div { border: 1px solid #d0d5dd; padding: 10px; }
    .signoff { height: 38px; min-width: 120px; }
    @media print { button { display: none; } body { margin: 12mm; } }
  </style>
</head>
<body>
  <button onclick="window.print()">Print</button>
  <h1>Menu publish gate blockers</h1>
  <p class="meta">Restaurant: ${htmlCell(summary.restaurantSlug)} | Generated: ${htmlCell(summary.generatedAt)}</p>
  <div class="summary">
    <div><strong>Publishable</strong><br>${summary.publishable ? "yes" : "no"}</div>
    <div><strong>Active items</strong><br>${summary.activeItems}</div>
    <div><strong>Blocking issues</strong><br>${summary.issues.length}</div>
    <div><strong>Needs attention</strong><br>${summary.needsAttentionItems}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Category</th>
        <th>Item</th>
        <th>Code</th>
        <th>Severity</th>
        <th>Message</th>
        <th>Restaurant sign-off</th>
      </tr>
    </thead>
    <tbody>
      ${rows || `<tr><td colspan="6">No blocking issues found.</td></tr>`}
    </tbody>
  </table>
</body>
</html>`;
}

export async function getMenuPublishGateSummary(input: {
  restaurantId?: string | null;
  restaurantSlug?: string | null;
}): Promise<MenuPublishGateSummary> {
  const restaurantId = await resolveRestaurantId(input);
  const restaurant = await db.restaurant.findUnique({
    where: { id: restaurantId },
    select: { id: true, slug: true, supportedLocales: true }
  });
  if (!restaurant) throw new DomainError("NOT_FOUND", "Restaurant not found");

  const items = await db.menuItem.findMany({
    where: { restaurantId },
    include: {
      category: { include: { translations: true } },
      taxRate: true,
      translations: true,
      allergens: { include: { allergen: true } },
      tags: { include: { tag: true } },
      modifiers: { include: { modifier: { include: { options: { orderBy: { sortOrder: "asc" } } } } } },
      complianceReview: true
    },
    orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }, { sku: "asc" }]
  });

  const issues: MenuPublishGateIssue[] = [];
  const activeItems = items.filter((item) => item.isActive);
  const rejectedItems = activeItems.filter(isRejected);
  const confirmedItems = activeItems.filter((item) => isFullyConfirmed(item) && menuComplianceReviewFlags(item).length === 0);
  const missingTranslationItems = activeItems.filter((item) => !hasAllSupportedTranslations(item, restaurant.supportedLocales));
  const priceIssueItems = activeItems.filter((item) => item.basePriceCents <= 0);
  const needsAttentionItems = activeItems.filter((item) => menuComplianceReviewFlags(item).length > 0);

  for (const item of activeItems) {
    const base = issueBase(item);
    const flags = menuComplianceReviewFlags(item);

    if (!item.complianceReview) {
      issues.push({
        ...base,
        code: "review_missing",
        severity: "blocker",
        message: "Allergen, dietary tag, and TVA review has not been saved."
      });
    } else if (isRejected(item)) {
      issues.push({
        ...base,
        code: "review_rejected",
        severity: "blocker",
        message: "At least one compliance review field is rejected."
      });
    } else if (!isFullyConfirmed(item)) {
      issues.push({
        ...base,
        code: "review_unconfirmed",
        severity: "blocker",
        message: "Allergen, dietary tag, and TVA review must all be confirmed."
      });
    }

    for (const flag of flags) {
      issues.push({
        ...base,
        code: flag,
        severity: "blocker",
        message: "Structured menu data still has a review flag."
      });
    }

    if (!hasAllSupportedTranslations(item, restaurant.supportedLocales)) {
      issues.push({
        ...base,
        code: "missing_translation",
        severity: "blocker",
        message: `Missing at least one supported locale translation: ${restaurant.supportedLocales.join(", ")}.`
      });
    }

    if (item.basePriceCents <= 0) {
      issues.push({
        ...base,
        code: "invalid_price",
        severity: "blocker",
        message: "Active guest-facing items must have a positive cents price."
      });
    }
  }

  const blockerIssues = issues.filter((issue) => issue.severity === "blocker");
  return {
    restaurantId: restaurant.id,
    restaurantSlug: restaurant.slug,
    generatedAt: new Date().toISOString(),
    publishable: blockerIssues.length === 0,
    totalItems: items.length,
    activeItems: activeItems.length,
    inactiveItems: items.filter((item) => !item.isActive).length,
    soldOutItems: activeItems.filter((item) => item.isSoldOut).length,
    confirmedItems: confirmedItems.length,
    pendingItems: activeItems.length - confirmedItems.length - rejectedItems.length,
    rejectedItems: rejectedItems.length,
    missingTranslationItems: missingTranslationItems.length,
    priceIssueItems: priceIssueItems.length,
    needsAttentionItems: needsAttentionItems.length,
    issues
  };
}

export async function assertMenuPublishableForPublicAccess(input: { restaurantSlug: string }) {
  if (!shouldEnforceMenuPublishGate()) return;
  const summary = await getMenuPublishGateSummary({ restaurantSlug: input.restaurantSlug });
  if (!summary.publishable) {
    throw new DomainError("MENU_NOT_READY", "Menu is not ready for public guest access", {
      restaurantSlug: summary.restaurantSlug,
      activeItems: summary.activeItems,
      blockerIssues: summary.issues.filter((issue) => issue.severity === "blocker").slice(0, 20),
      issueCount: summary.issues.filter((issue) => issue.severity === "blocker").length
    });
  }
}
