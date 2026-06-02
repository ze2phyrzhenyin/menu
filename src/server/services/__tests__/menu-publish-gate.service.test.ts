import { afterEach, describe, expect, it, vi } from "vitest";
import {
  groupMenuPublishGateIssuesByItem,
  menuPublishGateIssuesToCsv,
  menuPublishGateIssuesToHtml,
  menuPublishGateItemSummaryToCsv,
  shouldEnforceMenuPublishGate,
  type MenuPublishGateSummary
} from "@/server/services/menu-publish-gate.service";

const summary: MenuPublishGateSummary = {
  restaurantId: "restaurant-1",
  restaurantSlug: "au-gascon",
  generatedAt: "2026-05-28T10:00:00.000Z",
  publishable: false,
  totalItems: 2,
  activeItems: 2,
  inactiveItems: 0,
  soldOutItems: 0,
  confirmedItems: 0,
  pendingItems: 2,
  rejectedItems: 0,
  missingTranslationItems: 1,
  priceIssueItems: 0,
  needsAttentionItems: 2,
  issues: [
    {
      menuItemId: "item-1",
      sku: "SKU-1",
      category: "Entrées",
      itemFr: "Foie gras, chutney",
      code: "review_missing",
      severity: "blocker",
      message: "Allergen, dietary tag, and TVA review has not been saved."
    },
    {
      menuItemId: "item-2",
      sku: "SKU-2",
      category: "Desserts",
      itemFr: "Cake <special>",
      code: "missing_translation",
      severity: "blocker",
      message: "Missing translation for \"zh\" locale."
    },
    {
      menuItemId: "item-2",
      sku: "SKU-2",
      category: "Desserts",
      itemFr: "Cake <special>",
      code: "review_missing",
      severity: "blocker",
      message: "Allergen, dietary tag, and TVA review has not been saved."
    }
  ]
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("menu publish gate exports", () => {
  it("exports CSV with escaped commas and quotes", () => {
    const csv = menuPublishGateIssuesToCsv(summary);

    expect(csv).toContain("category,item fr,sku,blocker code,severity,message,menu item id");
    expect(csv).toContain('"Foie gras, chutney"');
    expect(csv).toContain('"Missing translation for ""zh"" locale."');
    expect(csv.endsWith("\n")).toBe(true);
  });

  it("exports printable HTML with escaped item names and sign-off column", () => {
    const html = menuPublishGateIssuesToHtml(summary);

    expect(html).toContain("Menu publish gate blockers");
    expect(html).toContain("au-gascon");
    expect(html).toContain("Cake &lt;special&gt;");
    expect(html).toContain("Restaurant sign-off");
    expect(html).toContain("window.print()");
  });

  it("groups publish blockers by menu item for compact restaurant review", () => {
    const grouped = groupMenuPublishGateIssuesByItem(summary);

    expect(grouped[0]).toMatchObject({
      menuItemId: "item-2",
      blockerCount: 2,
      blockerCodes: ["missing_translation", "review_missing"]
    });
    expect(grouped[1]).toMatchObject({
      menuItemId: "item-1",
      blockerCount: 1,
      blockerCodes: ["review_missing"]
    });
  });

  it("exports item summary CSV with one row per affected item", () => {
    const csv = menuPublishGateItemSummaryToCsv(summary);

    expect(csv).toContain("category,item fr,sku,blocker count,blocker codes,messages,menu item id");
    expect(csv).toContain("Desserts,Cake <special>,SKU-2,2");
    expect(csv).toContain("missing_translation; review_missing");
    expect(csv.endsWith("\n")).toBe(true);
  });
});

describe("menu publish gate enforcement switch", () => {
  it("uses explicit override before NODE_ENV", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SMART_MENU_ENFORCE_MENU_REVIEW", "false");
    expect(shouldEnforceMenuPublishGate()).toBe(false);

    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("SMART_MENU_ENFORCE_MENU_REVIEW", "true");
    expect(shouldEnforceMenuPublishGate()).toBe(true);
  });

  it("defaults to production-only enforcement", () => {
    delete process.env.SMART_MENU_ENFORCE_MENU_REVIEW;
    vi.stubEnv("NODE_ENV", "test");
    expect(shouldEnforceMenuPublishGate()).toBe(false);
    vi.stubEnv("NODE_ENV", "production");
    expect(shouldEnforceMenuPublishGate()).toBe(true);
  });
});
