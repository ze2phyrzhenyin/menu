import { describe, expect, it } from "vitest";
import { buildFocusedReviewHref, parseFocusedReviewItemIds } from "@/lib/admin-review-focus";

describe("admin review focus helpers", () => {
  it("parses single and multi-item review focus params without duplicates", () => {
    expect(parseFocusedReviewItemIds({ focusItemId: " item-1 ", focusItemIds: "item-2,item-1,, item-3 " })).toEqual([
      "item-1",
      "item-2",
      "item-3"
    ]);
  });

  it("builds a multi-item menu review href with return context", () => {
    const href = buildFocusedReviewHref({
      restaurantSlug: "au-gascon",
      menuItemIds: ["item-1", "item-2"],
      returnTo: "/fr/admin/recommendations?restaurantSlug=au-gascon"
    });

    expect(href).toBe(
      "/fr/admin/menu-review?restaurantSlug=au-gascon&focusItemIds=item-1%2Citem-2&returnTo=%2Ffr%2Fadmin%2Frecommendations%3FrestaurantSlug%3Dau-gascon"
    );
  });
});
