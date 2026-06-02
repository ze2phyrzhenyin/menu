export type ReviewStatus = "NEEDS_REVIEW" | "CONFIRMED" | "REJECTED";

export type ReviewDecision = "UNREVIEWED" | "PARTIAL" | "CONFIRMED";

export type MenuReviewSummaryRow = {
  category: string;
  allergenStatus: ReviewStatus;
  dietaryTagStatus: ReviewStatus;
  tvaStatus: ReviewStatus;
  reviewDecision: ReviewDecision;
  reviewFlags: string;
};

export type MenuReviewCategorySummary = {
  category: string;
  total: number;
  pending: number;
  rejected: number;
  confirmed: number;
  needsAttention: number;
  allergenOpen: number;
  dietaryTagOpen: number;
  tvaOpen: number;
  choiceIssues: number;
};

export type MenuReviewTotals = Omit<MenuReviewCategorySummary, "category">;

export function getMenuReviewRowState(row: MenuReviewSummaryRow): "pending" | "rejected" | "confirmed" {
  if (row.reviewDecision === "CONFIRMED") return "confirmed";
  if ([row.allergenStatus, row.dietaryTagStatus, row.tvaStatus].includes("REJECTED")) return "rejected";
  return "pending";
}

export function isMenuReviewRowNeedsAttention(row: MenuReviewSummaryRow): boolean {
  return row.reviewFlags !== "ready_for_restaurant_confirmation";
}

export function isMenuReviewRowChoiceIssue(row: MenuReviewSummaryRow): boolean {
  return row.reviewFlags.split(",").some((flag) => flag.trim().startsWith("modifier_") || flag.trim().startsWith("modifier "));
}

export function summarizeMenuReviewByCategory(rows: MenuReviewSummaryRow[]): MenuReviewCategorySummary[] {
  const summaries = new Map<string, MenuReviewCategorySummary>();

  for (const row of rows) {
    const summary =
      summaries.get(row.category) ??
      {
        category: row.category,
        total: 0,
        pending: 0,
        rejected: 0,
        confirmed: 0,
        needsAttention: 0,
        allergenOpen: 0,
        dietaryTagOpen: 0,
        tvaOpen: 0,
        choiceIssues: 0
      };
    const state = getMenuReviewRowState(row);
    summary.total += 1;
    summary[state] += 1;
    if (isMenuReviewRowNeedsAttention(row)) summary.needsAttention += 1;
    if (row.allergenStatus !== "CONFIRMED") summary.allergenOpen += 1;
    if (row.dietaryTagStatus !== "CONFIRMED") summary.dietaryTagOpen += 1;
    if (row.tvaStatus !== "CONFIRMED") summary.tvaOpen += 1;
    if (isMenuReviewRowChoiceIssue(row)) summary.choiceIssues += 1;
    summaries.set(row.category, summary);
  }

  return [...summaries.values()].sort((left, right) => left.category.localeCompare(right.category));
}

export function summarizeMenuReviewTotals(rows: MenuReviewSummaryRow[]): MenuReviewTotals {
  return summarizeMenuReviewByCategory(rows).reduce<MenuReviewTotals>(
    (totals, category) => ({
      total: totals.total + category.total,
      pending: totals.pending + category.pending,
      rejected: totals.rejected + category.rejected,
      confirmed: totals.confirmed + category.confirmed,
      needsAttention: totals.needsAttention + category.needsAttention,
      allergenOpen: totals.allergenOpen + category.allergenOpen,
      dietaryTagOpen: totals.dietaryTagOpen + category.dietaryTagOpen,
      tvaOpen: totals.tvaOpen + category.tvaOpen,
      choiceIssues: totals.choiceIssues + category.choiceIssues
    }),
    {
      total: 0,
      pending: 0,
      rejected: 0,
      confirmed: 0,
      needsAttention: 0,
      allergenOpen: 0,
      dietaryTagOpen: 0,
      tvaOpen: 0,
      choiceIssues: 0
    }
  );
}
