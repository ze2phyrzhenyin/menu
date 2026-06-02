import { describe, expect, it } from "vitest";
import {
  filterMenuComplianceReviewExportRows,
  menuComplianceReviewCategorySummaryRowsToCsv,
  menuComplianceReviewExportRowsToCsv,
  menuComplianceReviewExportRowsToHtml,
  menuComplianceReviewFlags,
  type MenuComplianceReviewExportRow
} from "@/server/services/menu-compliance-review.service";

describe("menu compliance review export", () => {
  it("keeps conflict flags explicit", () => {
    expect(
      menuComplianceReviewFlags({
        isAlcohol: false,
        taxRate: { name: "TVA 20%" },
        allergens: [],
        tags: [{ tag: { code: "alcohol" } }],
        modifiers: [
          {
            modifier: {
              name: "Entrée au choix",
              isRequired: true,
              minChoices: 1,
              maxChoices: 1,
              options: [{ name: "Rillettes", isActive: false, priceDeltaCents: 0 }]
            }
          }
        ]
      })
    ).toEqual(
      expect.arrayContaining([
        "allergens_to_confirm",
        "non_alcohol_tva_20_review",
        "alcohol_tag_without_alcohol_flag",
        "modifier_required_options_unavailable"
      ])
    );
  });

  it("allows explicit restaurant confirmation that an item has no listed allergens or dietary tags", () => {
    expect(
      menuComplianceReviewFlags({
        isAlcohol: false,
        taxRate: { name: "TVA 5.5%" },
        allergens: [],
        tags: [],
        complianceReview: {
          allergenStatus: "CONFIRMED",
          dietaryTagStatus: "CONFIRMED",
          tvaStatus: "CONFIRMED"
        }
      })
    ).toEqual([]);
  });

  it("exports reviewer signature fields to CSV", () => {
    const csv = menuComplianceReviewExportRowsToCsv([confirmedRow]);

    expect(csv).toContain("reviewed by name,reviewed by email,reviewed by role,reviewed at");
    expect(csv).toContain("Owner,owner@example.invalid,OWNER,2026-05-28T08:00:00.000Z");
    expect(csv).toContain('"Kitchen, accounting confirmed."');
  });

  it("filters review rows for pending and confirmed exports", () => {
    expect(filterMenuComplianceReviewExportRows([confirmedRow, needsAttentionRow], "confirmed")).toEqual([confirmedRow]);
    expect(filterMenuComplianceReviewExportRows([confirmedRow, needsAttentionRow], "needs-attention")).toEqual([needsAttentionRow]);
    expect(filterMenuComplianceReviewExportRows([confirmedRow, needsAttentionRow], "unconfirmed")).toEqual([needsAttentionRow]);
  });

  it("generates a printable HTML review package", () => {
    const html = menuComplianceReviewExportRowsToHtml([needsAttentionRow], {
      restaurantSlug: "au-gascon",
      filter: "needs-attention",
      generatedAt: "2026-05-28T08:00:00.000Z"
    });
    expect(html).toContain("Menu compliance review print package");
    expect(html).toContain("Restaurant: au-gascon");
    expect(html).toContain("allergens_to_confirm");
    expect(html).toContain("window.print()");
  });

  it("exports a category sign-off summary CSV", () => {
    const csv = menuComplianceReviewCategorySummaryRowsToCsv([confirmedRow, needsAttentionRow]);

    expect(csv).toContain("category,items,pending,rejected,confirmed,needs attention,allergen open,dietary tag open,TVA open,set-menu issues");
    expect(csv).toContain("Plats,2,1,0,1,1,1,1,1,0");
    expect(csv).toContain("TOTAL,2,1,0,1,1,1,1,1,0");
  });
});

const confirmedRow: MenuComplianceReviewExportRow = {
  sku: "MAIN-1",
  category: "Plats",
  itemFr: "Poulet roti",
  priceCents: 1200,
  price: "12.00 EUR",
  tva: "TVA 10%",
  alcohol: "no",
  allergens: "milk (Lait)",
  dietaryTags: "signature (Signature)",
  reviewFlags: "ready_for_restaurant_confirmation",
  allergenStatus: "CONFIRMED",
  dietaryTagStatus: "CONFIRMED",
  tvaStatus: "CONFIRMED",
  reviewDecision: "CONFIRMED",
  reviewedByName: "Owner",
  reviewedByEmail: "owner@example.invalid",
  reviewedByRole: "OWNER",
  reviewedAt: "2026-05-28T08:00:00.000Z",
  notes: "Kitchen, accounting confirmed.",
  signOff: "Confirmed by Owner at 2026-05-28T08:00:00.000Z"
};

const needsAttentionRow: MenuComplianceReviewExportRow = {
  ...confirmedRow,
  sku: "DESSERT-1",
  itemFr: "Cheesecake",
  allergens: "TO CONFIRM",
  dietaryTags: "TO CONFIRM",
  reviewFlags: "allergens_to_confirm, dietary_tags_to_confirm",
  allergenStatus: "NEEDS_REVIEW",
  dietaryTagStatus: "NEEDS_REVIEW",
  tvaStatus: "NEEDS_REVIEW",
  reviewDecision: "UNREVIEWED",
  reviewedByName: "",
  reviewedByEmail: "",
  reviewedByRole: "",
  reviewedAt: "",
  notes: "",
  signOff: ""
};
