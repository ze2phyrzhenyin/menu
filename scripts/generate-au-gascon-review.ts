import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

type LocaleTranslation = {
  name: string;
  description?: string;
  highlights?: string;
};

type ImportCategory = {
  key: string;
  sortOrder: number;
  translations: Record<string, LocaleTranslation>;
};

type ImportItem = {
  sku: string;
  categoryKey: string;
  price: string;
  priceCents: number;
  taxRateName: string;
  sortOrder: number;
  flags: {
    isActive: boolean;
    isRecommended?: boolean;
    isSignature?: boolean;
    isAlcohol?: boolean;
    isSoldOut?: boolean;
  };
  spiceLevel: number;
  suitableForKids: boolean;
  suitableForSharing: boolean;
  allergens: string[];
  dietaryTags: string[];
  translations: Record<string, LocaleTranslation>;
};

type ImportDocument = {
  restaurantSlug: string;
  currency: string;
  categories: ImportCategory[];
  items: ImportItem[];
};

const inputPath = "data/au-gascon-menu.import.json";
const outputPath = "docs/product/AU_GASCON_MENU_REVIEW_CHECKLIST.md";
const allergenTvaOutputPath = "docs/product/AU_GASCON_TVA_ALLERGEN_REVIEW.md";
const allergenTvaCsvOutputPath = "docs/product/AU_GASCON_TVA_ALLERGEN_REVIEW.csv";
const allergenTvaHtmlOutputPath = "docs/product/AU_GASCON_TVA_ALLERGEN_REVIEW.html";
const signOffSummaryOutputPath = "docs/product/AU_GASCON_SIGN_OFF_SUMMARY.md";
const humanDecisionInputCsvOutputPath = "docs/product/AU_GASCON_HUMAN_DECISION_INPUT.csv";
const pilotDecisionInputCsvOutputPath = "docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv";
const pilotDecisionSkus = [
  "SOFTS-COCA-COLA-33CL",
  "SOFTS-COCA-ZERO-33CL",
  "SOFTS-EAU-MINERALE-VITTEL-100CL",
  "SOFTS-EAU-MINERALE-VITTEL-50CL",
  "SOFTS-FANTA-25CL",
  "SOFTS-FUZETEA-SAVEUR-PECHE-25CL",
  "SOFTS-JUS-DE-FRUITS-25CL",
  "SOFTS-LIMONADE-SPRITE-CITRON-CITRON-VERT-25CL",
  "SOFTS-ORANGINA-33CL",
  "SOFTS-SCHWEPPES-TONIC-33CL"
];

function cell(value: unknown): string {
  return String(value ?? "")
    .replace(/\|/g, "\\|")
    .replace(/\n+/g, " ")
    .trim();
}

function table(headers: string[], rows: Array<Array<string | number>>): string {
  if (rows.length === 0) return "_None._\n";
  return [
    `| ${headers.map(cell).join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map((row) => `| ${row.map(cell).join(" | ")} |`)
  ].join("\n") + "\n";
}

function csvCell(value: unknown): string {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csv(headers: string[], rows: Array<Array<string | number>>): string {
  return [[...headers], ...rows].map((row) => row.map(csvCell).join(",")).join("\n") + "\n";
}

function htmlCell(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function itemName(item: ImportItem, locale = "fr"): string {
  return item.translations[locale]?.name ?? item.translations.fr?.name ?? item.sku;
}

function categoryName(categoryByKey: Map<string, ImportCategory>, key: string, locale = "fr"): string {
  const category = categoryByKey.get(key);
  return category?.translations[locale]?.name ?? key;
}

function itemReviewRow(categoryByKey: Map<string, ImportCategory>, item: ImportItem): Array<string | number> {
  return [
    item.sku,
    categoryName(categoryByKey, item.categoryKey),
    itemName(item, "fr"),
    item.translations.zh?.name ?? "",
    item.price,
    item.taxRateName
  ];
}

function needsEnglishReview(item: ImportItem): boolean {
  return /English draft requires restaurant review|requires restaurant review/i.test(
    `${item.translations.en?.description ?? ""} ${item.translations.en?.highlights ?? ""}`
  );
}

function isModelingReviewItem(item: ImportItem): boolean {
  if (["sides", "sauces"].includes(item.categoryKey)) return true;
  return /PERRIER|CAFE-GOURMAND|THE-GOURMAND|CAFE-ALLONGE|GINGER-BEER|RED-BULL/.test(item.sku);
}

function allergenTvaReviewFlags(item: ImportItem): string[] {
  const flags: string[] = [];
  const hasAlcoholTag = item.dietaryTags.includes("alcohol");
  const hasVegetarianTag = item.dietaryTags.includes("vegetarian");
  const hasVeganTag = item.dietaryTags.includes("vegan");
  const hasHalalFriendlyTag = item.dietaryTags.includes("halal-friendly");
  const hasGlutenFreeFriendlyTag = item.dietaryTags.includes("gluten-free-friendly");
  const hasMeatOrSeafoodTag = item.dietaryTags.some((tag) => ["beef", "pork", "chicken", "seafood"].includes(tag));

  if (item.allergens.length === 0) flags.push("allergens_to_confirm");
  if (item.dietaryTags.length === 0) flags.push("dietary_tags_to_confirm");
  if (item.flags.isAlcohol && item.taxRateName !== "TVA 20%") flags.push("alcohol_tva_not_20");
  if (!item.flags.isAlcohol && item.taxRateName === "TVA 20%") flags.push("non_alcohol_tva_20_review");
  if (item.flags.isAlcohol && !hasAlcoholTag) flags.push("alcohol_tag_missing");
  if (!item.flags.isAlcohol && hasAlcoholTag) flags.push("alcohol_tag_without_alcohol_flag");
  if (hasVegetarianTag && hasMeatOrSeafoodTag) flags.push("vegetarian_tag_conflicts_with_meat_or_seafood");
  if (hasVeganTag && (hasMeatOrSeafoodTag || item.allergens.some((allergen) => ["milk", "eggs"].includes(allergen)))) {
    flags.push("vegan_tag_conflicts_with_animal_product");
  }
  if (hasHalalFriendlyTag && (item.dietaryTags.includes("pork") || hasAlcoholTag)) flags.push("halal_friendly_conflict");
  if (hasGlutenFreeFriendlyTag && item.allergens.includes("gluten")) flags.push("gluten_free_friendly_conflict");
  if (!["TVA 10%", "TVA 20%", "TVA 5.5%"].includes(item.taxRateName)) flags.push("unknown_tva");

  return flags.length > 0 ? flags : ["ready_for_restaurant_confirmation"];
}

function allergenTvaReviewRow(categoryByKey: Map<string, ImportCategory>, item: ImportItem): Array<string | number> {
  return [
    item.sku,
    categoryName(categoryByKey, item.categoryKey),
    itemName(item, "fr"),
    item.price,
    item.taxRateName,
    item.flags.isAlcohol ? "yes" : "no",
    item.allergens.length > 0 ? item.allergens.join(", ") : "TO CONFIRM",
    item.dietaryTags.length > 0 ? item.dietaryTags.join(", ") : "TO CONFIRM",
    allergenTvaReviewFlags(item).join(", "),
    "- [ ]",
    "",
    "",
    ""
  ];
}

function reviewerRolesForItem(item: ImportItem): string {
  const roles = new Set<string>();
  const flags = allergenTvaReviewFlags(item);
  if (needsEnglishReview(item) || isModelingReviewItem(item)) roles.add("owner/manager");
  if (flags.some((flag) => flag.includes("allergen") || flag.includes("dietary") || flag.includes("conflict"))) roles.add("kitchen lead");
  roles.add("accounting/TVA reviewer");
  return Array.from(roles).join("; ");
}

function decisionPriority(item: ImportItem): string {
  const flags = allergenTvaReviewFlags(item);
  if (flags.includes("allergens_to_confirm") || flags.includes("dietary_tags_to_confirm")) return "P0 structured blocker";
  if (isModelingReviewItem(item)) return "P1 modeling decision";
  if (needsEnglishReview(item)) return "P2 translation review";
  return "P3 final confirmation";
}

function modelingReviewReason(item: ImportItem): string {
  const reasons: string[] = [];
  if (["sides", "sauces"].includes(item.categoryKey)) reasons.push("confirm standalone item vs future modifier");
  if (/PERRIER/.test(item.sku)) reasons.push("resolve source price conflict");
  if (/CAFE-GOURMAND|THE-GOURMAND|CAFE-ALLONGE|GINGER-BEER|RED-BULL/.test(item.sku)) {
    reasons.push("confirm split source row");
  }
  if ((item as ImportItem & { bundleChoices?: unknown[] }).bundleChoices?.length) reasons.push("confirm set-menu choice structure");
  return reasons.join("; ");
}

function humanDecisionInputRow(categoryByKey: Map<string, ImportCategory>, item: ImportItem): Array<string | number> {
  const flags = allergenTvaReviewFlags(item);
  const reviewFlags = flags.join(", ");
  const needsAdminUpdate = reviewFlags !== "ready_for_restaurant_confirmation" || isModelingReviewItem(item) ? "yes" : "no";

  return [
    decisionPriority(item),
    reviewerRolesForItem(item),
    item.sku,
    categoryName(categoryByKey, item.categoryKey),
    itemName(item, "fr"),
    item.translations.en?.name ?? "",
    item.translations.zh?.name ?? "",
    item.price,
    item.priceCents,
    item.taxRateName,
    item.flags.isAlcohol ? "yes" : "no",
    item.allergens.length > 0 ? item.allergens.join("; ") : "TO CONFIRM",
    item.dietaryTags.length > 0 ? item.dietaryTags.join("; ") : "TO CONFIRM",
    reviewFlags,
    modelingReviewReason(item),
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    needsAdminUpdate
  ];
}

function categorySignOffRow(categoryByKey: Map<string, ImportCategory>, category: ImportCategory, items: ImportItem[]): Array<string | number> {
  const categoryItems = items.filter((item) => item.categoryKey === category.key);
  const rowsWithFlags = categoryItems.filter((item) => allergenTvaReviewFlags(item).join(", ") !== "ready_for_restaurant_confirmation");
  return [
    categoryName(categoryByKey, category.key),
    categoryItems.length,
    categoryItems.filter((item) => item.allergens.length === 0).length,
    categoryItems.filter((item) => item.dietaryTags.length === 0).length,
    categoryItems.filter((item) => item.taxRateName === "TVA 10%").length,
    categoryItems.filter((item) => item.taxRateName === "TVA 20%").length,
    rowsWithFlags.length,
    categoryItems.length - rowsWithFlags.length,
    "- [ ]"
  ];
}

async function main(): Promise<void> {
  const document = JSON.parse(await readFile(inputPath, "utf8")) as ImportDocument;
  const categoryByKey = new Map(document.categories.map((category) => [category.key, category]));
  const items = [...document.items].sort((a, b) => a.categoryKey.localeCompare(b.categoryKey) || a.sortOrder - b.sortOrder);

  const englishReview = items.filter(needsEnglishReview);
  const missingAllergens = items.filter((item) => item.allergens.length === 0);
  const modelingReview = items.filter(isModelingReviewItem);
  const tva20 = items.filter((item) => item.taxRateName === "TVA 20%");
  const tva10 = items.filter((item) => item.taxRateName === "TVA 10%");
  const missingDietaryTags = items.filter((item) => item.dietaryTags.length === 0);
  const alcoholNotTva20 = items.filter((item) => item.flags.isAlcohol && item.taxRateName !== "TVA 20%");
  const nonAlcoholTva20 = items.filter((item) => !item.flags.isAlcohol && item.taxRateName === "TVA 20%");
  const alcoholTagMismatch = items.filter(
    (item) => (item.flags.isAlcohol && !item.dietaryTags.includes("alcohol")) || (!item.flags.isAlcohol && item.dietaryTags.includes("alcohol"))
  );
  const dietaryTagConflicts = items.filter((item) =>
    allergenTvaReviewFlags(item).some((flag) => flag.includes("_conflict") || flag.includes("_conflicts_"))
  );
  const categoryStats = document.categories.map((category) => {
    const categoryItems = items.filter((item) => item.categoryKey === category.key);
    return [
      category.key,
      categoryName(categoryByKey, category.key),
      categoryItems.length,
      categoryItems.filter((item) => item.taxRateName === "TVA 10%").length,
      categoryItems.filter((item) => item.taxRateName === "TVA 20%").length,
      categoryItems.filter((item) => item.allergens.length === 0).length
    ];
  });

  const lines = [
    "# Au Gascon Menu Review Checklist",
    "",
    "Generated from `data/au-gascon-menu.import.json`.",
    "",
    "This checklist is for human menu review before any staging or production import. It is not legal, accounting, or allergen advice.",
    "",
    "## Summary",
    "",
    `- restaurant slug: \`${document.restaurantSlug}\``,
    `- categories: ${document.categories.length}`,
    `- items: ${items.length}`,
    `- TVA 10% items: ${tva10.length}`,
    `- TVA 20% items: ${tva20.length}`,
    `- English draft translations needing review: ${englishReview.length}`,
    `- items with no inferred allergen: ${missingAllergens.length}`,
    `- modeling / split rows needing review: ${modelingReview.length}`,
    `- alcohol items not using TVA 20%: ${alcoholNotTva20.length}`,
    `- non-alcohol items using TVA 20%: ${nonAlcoholTva20.length}`,
    "",
    "## Category Totals",
    "",
    table(["key", "French category", "items", "TVA 10%", "TVA 20%", "missing allergens"], categoryStats),
    "",
    "## Required Manual Decisions",
    "",
    "- [ ] Confirm all English draft translations.",
    "- [ ] Confirm Chinese names and descriptions are aligned with the matching French source rows.",
    "- [ ] Confirm every allergen assignment with restaurant staff.",
    "- [ ] Confirm TVA 10% / 20% assignments with accounting before production.",
    "- [ ] Confirm `Perrier 33cl` source price conflict; current import keeps `3,00€`.",
    "- [ ] Confirm whether sides and sauces should remain standalone orderable items or become modifiers later.",
    "- [ ] Confirm whether menu formulas are orderable items, informational items, or future bundle/modifier structures.",
    "- [ ] Confirm no online payment, Stripe, POS, AI, loyalty, or delivery behavior is implied by this menu data.",
    "",
    "## English Draft Translation Review",
    "",
    table(["sku", "category", "fr", "zh", "price", "TVA"], englishReview.map((item) => itemReviewRow(categoryByKey, item))),
    "",
    "## Missing Allergen Review",
    "",
    table(["sku", "category", "fr", "zh", "price", "TVA"], missingAllergens.map((item) => itemReviewRow(categoryByKey, item))),
    "",
    "## Modeling And Split Row Review",
    "",
    table(["sku", "category", "fr", "zh", "price", "TVA"], modelingReview.map((item) => itemReviewRow(categoryByKey, item))),
    "",
    "## TVA 20% Review",
    "",
    "All TVA 20% rows are currently marked as alcohol. Confirm this before production.",
    "",
    table(["sku", "category", "fr", "zh", "price", "TVA"], tva20.map((item) => itemReviewRow(categoryByKey, item))),
    "",
    "## Regenerate",
    "",
    "```bash",
    "pnpm run menu:review:au-gascon",
    "```",
    ""
  ];

  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, lines.join("\n"), "utf8");

  const allergenTvaLines = [
    "# Au Gascon Allergens / Dietary Tags / TVA Review",
    "",
    "Generated from `data/au-gascon-menu.import.json`.",
    "",
    "This table is intentionally scoped to allergen, dietary tag, and TVA confirmation. It is not legal, accounting, or allergen advice.",
    "",
    "## Summary",
    "",
    `- restaurant slug: \`${document.restaurantSlug}\``,
    `- items: ${items.length}`,
    `- TVA 10% items: ${tva10.length}`,
    `- TVA 20% items: ${tva20.length}`,
    `- items with no inferred allergen: ${missingAllergens.length}`,
    `- items with no inferred dietary tag: ${missingDietaryTags.length}`,
    `- alcohol items not using TVA 20%: ${alcoholNotTva20.length}`,
    `- non-alcohol items using TVA 20%: ${nonAlcoholTva20.length}`,
    `- alcohol flag/tag mismatches: ${alcoholTagMismatch.length}`,
    `- dietary tag conflicts: ${dietaryTagConflicts.length}`,
    "",
    "## Restaurant Review Instructions",
    "",
    "- Confirm allergens from the kitchen recipe, not from the generated import.",
    "- Confirm dietary tags from restaurant policy and supplier information.",
    "- Confirm TVA with accounting before production import.",
    "- Treat `TO CONFIRM` as incomplete, not as allergen-free.",
    "- After confirmation, update the structured menu item fields in admin; do not bury corrections in free text.",
    "",
    "## Review Table",
    "",
    table(
      [
        "sku",
        "category",
        "fr item",
        "price",
        "TVA",
        "alcohol",
        "allergens",
        "dietaryTags",
        "review flags",
        "confirmed",
        "reviewed by",
        "reviewed at",
        "notes"
      ],
      items.map((item) => allergenTvaReviewRow(categoryByKey, item))
    ),
    "",
    "## Regenerate",
    "",
    "```bash",
    "pnpm run menu:review:au-gascon",
    "```",
    ""
  ];

  const allergenTvaHeaders = [
    "sku",
    "category",
    "fr item",
    "price",
    "TVA",
    "alcohol",
    "allergens",
    "dietaryTags",
    "review flags",
    "confirmed",
    "reviewed by",
    "reviewed at",
    "notes"
  ];
  const allergenTvaRows = items.map((item) => allergenTvaReviewRow(categoryByKey, item));
  const humanDecisionInputHeaders = [
    "priority",
    "reviewer roles",
    "sku",
    "category",
    "fr item",
    "en item",
    "zh item",
    "current price",
    "current price cents",
    "current TVA",
    "current alcohol flag",
    "current allergens",
    "current dietary tags",
    "current review flags",
    "modeling review reason",
    "owner translation decision",
    "kitchen allergen status",
    "kitchen corrected allergens",
    "kitchen dietary status",
    "kitchen corrected dietary tags",
    "accounting TVA status",
    "accounting corrected TVA",
    "price decision",
    "modeling decision",
    "reviewer name",
    "reviewer role",
    "source notes",
    "admin update required"
  ];
  const priorityOrder = new Map([
    ["P0 structured blocker", 0],
    ["P1 modeling decision", 1],
    ["P2 translation review", 2],
    ["P3 final confirmation", 3]
  ]);
  const humanDecisionInputRows = [...items]
    .sort((a, b) => {
      const priorityDiff = (priorityOrder.get(decisionPriority(a)) ?? 99) - (priorityOrder.get(decisionPriority(b)) ?? 99);
      if (priorityDiff !== 0) return priorityDiff;
      const categoryDiff = categoryName(categoryByKey, a.categoryKey).localeCompare(categoryName(categoryByKey, b.categoryKey));
      if (categoryDiff !== 0) return categoryDiff;
      return itemName(a, "fr").localeCompare(itemName(b, "fr"));
    })
    .map((item) => humanDecisionInputRow(categoryByKey, item));
  const itemBySku = new Map(items.map((item) => [item.sku, item]));
  const pilotDecisionInputRows = pilotDecisionSkus
    .map((sku) => itemBySku.get(sku))
    .filter((item): item is ImportItem => Boolean(item))
    .map((item) => humanDecisionInputRow(categoryByKey, item));
  const allergenTvaHtml = [
    "<!doctype html>",
    '<html lang="fr">',
    "<head>",
    '  <meta charset="utf-8" />',
    "  <title>Au Gascon Allergens / Dietary Tags / TVA Review</title>",
    "  <style>",
    "    body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; margin: 24px; color: #1f2933; }",
    "    h1 { font-size: 24px; margin-bottom: 8px; }",
    "    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; margin: 16px 0; }",
    "    .summary div { border: 1px solid #ddd; padding: 10px; border-radius: 6px; }",
    "    table { width: 100%; border-collapse: collapse; font-size: 12px; }",
    "    th, td { border: 1px solid #ddd; padding: 6px; vertical-align: top; text-align: left; }",
    "    th { background: #f4f1ea; }",
    "    .flag { color: #991b1b; font-weight: 700; }",
    "    @media print { body { margin: 10mm; } table { font-size: 10px; } }",
    "  </style>",
    "</head>",
    "<body>",
    "  <h1>Au Gascon Allergens / Dietary Tags / TVA Review</h1>",
    "  <p>This printable table is for restaurant confirmation. It is not legal, accounting, or allergen advice.</p>",
    '  <section class="summary">',
    `    <div><strong>Items</strong><br />${items.length}</div>`,
    `    <div><strong>TVA 10%</strong><br />${tva10.length}</div>`,
    `    <div><strong>TVA 20%</strong><br />${tva20.length}</div>`,
    `    <div><strong>Missing allergens</strong><br />${missingAllergens.length}</div>`,
    `    <div><strong>Missing dietary tags</strong><br />${missingDietaryTags.length}</div>`,
    `    <div><strong>Dietary tag conflicts</strong><br />${dietaryTagConflicts.length}</div>`,
    "  </section>",
    "  <table>",
    `    <thead><tr>${allergenTvaHeaders.map((header) => `<th>${htmlCell(header)}</th>`).join("")}</tr></thead>`,
    "    <tbody>",
    ...allergenTvaRows.map(
      (row) =>
        `      <tr>${row
          .map((value, index) =>
            index === 8 && String(value) !== "ready_for_restaurant_confirmation"
              ? `<td class="flag">${htmlCell(value)}</td>`
              : `<td>${htmlCell(value)}</td>`
          )
          .join("")}</tr>`
    ),
    "    </tbody>",
    "  </table>",
    "</body>",
    "</html>",
    ""
  ].join("\n");

  const signOffRows = document.categories.map((category) => categorySignOffRow(categoryByKey, category, items));
  const signOffLines = [
    "# Au Gascon Restaurant Sign-off Summary",
    "",
    "Generated from `data/au-gascon-menu.import.json`.",
    "",
    "This compact table is for restaurant owner, kitchen, and accounting review. It is not legal, accounting, or allergen advice.",
    "",
    "## Category Summary",
    "",
    table(
      [
        "category",
        "items",
        "missing allergens",
        "missing dietary tags",
        "TVA 10%",
        "TVA 20%",
        "rows with flags",
        "ready rows",
        "restaurant signed"
      ],
      signOffRows
    ),
    "",
    "## Required Signatures",
    "",
    "| Role | Name | Date | Signature | Notes |",
    "| --- | --- | --- | --- | --- |",
    "| Owner / manager |  |  |  |  |",
    "| Kitchen lead |  |  |  |  |",
    "| Accounting / TVA reviewer |  |  |  |  |",
    "",
    "## Sign-off Conditions",
    "",
    "- [ ] Kitchen confirms allergen labels from recipes and supplier knowledge.",
    "- [ ] Restaurant confirms dietary tags and alcohol flags.",
    "- [ ] Accounting confirms TVA assignments.",
    "- [ ] Set-menu choice structures are reviewed where menus are sold as formulas.",
    "- [ ] No online payment, Stripe, POS integration, AI recommendation, loyalty, or delivery behavior is implied by this sign-off.",
    "",
    "## Regenerate",
    "",
    "```bash",
    "pnpm run menu:review:au-gascon",
    "```",
    ""
  ];

  await mkdir(dirname(allergenTvaOutputPath), { recursive: true });
  await writeFile(allergenTvaOutputPath, allergenTvaLines.join("\n"), "utf8");
  await writeFile(allergenTvaCsvOutputPath, csv(allergenTvaHeaders, allergenTvaRows), "utf8");
  await writeFile(allergenTvaHtmlOutputPath, allergenTvaHtml, "utf8");
  await writeFile(signOffSummaryOutputPath, signOffLines.join("\n"), "utf8");
  await writeFile(humanDecisionInputCsvOutputPath, csv(humanDecisionInputHeaders, humanDecisionInputRows), "utf8");
  await writeFile(pilotDecisionInputCsvOutputPath, csv(humanDecisionInputHeaders, pilotDecisionInputRows), "utf8");
  console.log(`wrote ${outputPath}`);
  console.log(`wrote ${allergenTvaOutputPath}`);
  console.log(`wrote ${allergenTvaCsvOutputPath}`);
  console.log(`wrote ${allergenTvaHtmlOutputPath}`);
  console.log(`wrote ${signOffSummaryOutputPath}`);
  console.log(`wrote ${humanDecisionInputCsvOutputPath}`);
  console.log(`wrote ${pilotDecisionInputCsvOutputPath}`);
  console.log({
    categories: document.categories.length,
    items: items.length,
    englishReview: englishReview.length,
    missingAllergens: missingAllergens.length,
    missingDietaryTags: missingDietaryTags.length,
    modelingReview: modelingReview.length,
    tva10: tva10.length,
    tva20: tva20.length,
    alcoholTagMismatch: alcoholTagMismatch.length,
    dietaryTagConflicts: dietaryTagConflicts.length
  });
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown Au Gascon review generation error";
  console.error(message);
  process.exitCode = 1;
});
