import { describe, expect, it } from "vitest";
import { latestRecommendationTaggingAuditSummary } from "@/lib/admin-tagging-audit-summary";

describe("admin tagging audit summary", () => {
  it("extracts the latest recommendation tagging audit metadata", () => {
    const summary = latestRecommendationTaggingAuditSummary(
      [
        {
          action: "recommendation_tagging.apply",
          createdAt: "2026-05-29T20:00:00.000Z",
          metadata: {
            termKey: "avoid-garlic",
            menuItemIds: ["item-1", "item-2"],
            appliedDietaryTagCodes: ["garlic"],
            appliedAllergenCodes: [],
            createdMenuItemTagLinks: 2,
            createdMenuItemAllergenLinks: 0,
            reviewResetItemIds: ["item-1"],
            reviewResetFields: ["dietaryTagStatus"]
          }
        }
      ],
      [
        { id: "item-1", translations: [{ locale: "fr", name: "Legumes a l'ail" }] },
        { id: "item-2", translations: [{ locale: "fr", name: "Soupe" }] }
      ]
    );

    expect(summary).toMatchObject({
      termKey: "avoid-garlic",
      appliedDietaryTagCodes: ["garlic"],
      affectedMenuItemIds: ["item-1"],
      affectedItemNames: ["Legumes a l'ail"],
      createdMenuItemTagLinks: 2,
      reviewResetFields: ["dietaryTagStatus"]
    });
  });

  it("falls back to selected item ids when no review reset happened", () => {
    const summary = latestRecommendationTaggingAuditSummary(
      [
        {
          action: "recommendation_tagging.apply",
          createdAt: "2026-05-29T20:00:00.000Z",
          metadata: {
            termKey: "avoid-onion",
            menuItemIds: ["item-1"],
            appliedDietaryTagCodes: ["onion"],
            reviewResetItemIds: []
          }
        }
      ],
      []
    );

    expect(summary?.affectedMenuItemIds).toEqual(["item-1"]);
    expect(summary?.affectedItemNames).toEqual(["item-1"]);
  });
});
