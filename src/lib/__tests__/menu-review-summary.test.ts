import { describe, expect, it } from "vitest";
import { summarizeMenuReviewByCategory, summarizeMenuReviewTotals, type MenuReviewSummaryRow } from "@/lib/menu-review-summary";

describe("menu review sign-off summary", () => {
  it("summarizes pending, rejected, confirmed, and attention counts by category", () => {
    const rows: MenuReviewSummaryRow[] = [
      {
        category: "Desserts",
        allergenStatus: "NEEDS_REVIEW",
        dietaryTagStatus: "NEEDS_REVIEW",
        tvaStatus: "NEEDS_REVIEW",
        reviewDecision: "UNREVIEWED",
        reviewFlags: "allergens_to_confirm, modifier_required_options_unavailable"
      },
      {
        category: "Desserts",
        allergenStatus: "REJECTED",
        dietaryTagStatus: "NEEDS_REVIEW",
        tvaStatus: "NEEDS_REVIEW",
        reviewDecision: "PARTIAL",
        reviewFlags: "ready_for_restaurant_confirmation"
      },
      {
        category: "Plats",
        allergenStatus: "CONFIRMED",
        dietaryTagStatus: "CONFIRMED",
        tvaStatus: "CONFIRMED",
        reviewDecision: "CONFIRMED",
        reviewFlags: "ready_for_restaurant_confirmation"
      }
    ];

    expect(summarizeMenuReviewByCategory(rows)).toEqual([
      {
        category: "Desserts",
        total: 2,
        pending: 1,
        rejected: 1,
        confirmed: 0,
        needsAttention: 1,
        allergenOpen: 2,
        dietaryTagOpen: 2,
        tvaOpen: 2,
        choiceIssues: 1
      },
      {
        category: "Plats",
        total: 1,
        pending: 0,
        rejected: 0,
        confirmed: 1,
        needsAttention: 0,
        allergenOpen: 0,
        dietaryTagOpen: 0,
        tvaOpen: 0,
        choiceIssues: 0
      }
    ]);
    expect(summarizeMenuReviewTotals(rows)).toEqual({
      total: 3,
      pending: 1,
      rejected: 1,
      confirmed: 1,
      needsAttention: 1,
      allergenOpen: 2,
      dietaryTagOpen: 2,
      tvaOpen: 2,
      choiceIssues: 1
    });
  });
});
