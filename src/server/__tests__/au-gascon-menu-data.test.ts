import { describe, expect, it } from "vitest";
import auGasconMenu from "../../../data/au-gascon-menu.import.json";
import { DEFAULT_MENU_IMPORT_REFERENCE, validateMenuImportDocument, type MenuImportDocument } from "../menu-import";

const document = auGasconMenu as MenuImportDocument;
type Locale = "fr" | "en" | "zh";

function categoryNames(locale: Locale = "fr") {
  return document.categories.map((category) => category.translations[locale]?.name);
}

function itemNames(locale: Locale = "fr") {
  return document.items.map((item) => item.translations[locale]?.name);
}

function itemBySku(sku: string) {
  const item = document.items.find((row) => row.sku === sku);
  expect(item).toBeTruthy();
  return item!;
}

describe("Au Gascon real menu import regression", () => {
  it("keeps the real menu import valid", () => {
    const result = validateMenuImportDocument(document, DEFAULT_MENU_IMPORT_REFERENCE);

    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.stats.categories).toBe(15);
    expect(result.stats.items).toBe(181);
  });

  it("keeps reviewed structural categories and split rows", () => {
    expect(categoryNames()).toContain("Accompagnements");
    expect(categoryNames()).toContain("Sauces maison");
    expect(categoryNames()).toContain("Vins en bouteille");
    expect(itemNames()).toContain("Café gourmand");
    expect(itemNames()).toContain("Thé gourmand");
    expect(itemNames()).toContain("Ginger beer 20cl");
    expect(itemNames()).toContain("Red Bull 25cl");
  });

  it("keeps cents-safe prices and expected TVA assignments", () => {
    const tvaCounts = document.items.reduce<Record<string, number>>((counts, item) => {
      counts[item.taxRateName] = (counts[item.taxRateName] ?? 0) + 1;
      expect(Number.isInteger(item.priceCents)).toBe(true);
      expect(item.priceCents).toBeGreaterThan(0);
      return counts;
    }, {});

    expect(tvaCounts["TVA 10%"]).toBe(96);
    expect(tvaCounts["TVA 20%"]).toBe(85);
    expect(document.items.filter((item) => item.flags?.isAlcohol && item.taxRateName !== "TVA 20%")).toEqual([]);
    expect(document.items.filter((item) => !item.flags?.isAlcohol && item.taxRateName === "TVA 20%")).toEqual([]);
  });

  it("keeps Chinese rows aligned with known French source rows", () => {
    expect(itemBySku("BURGERS-KIDS-HAMBUR-GERS").translations.zh.name).toBe("招牌汉堡");
    expect(itemBySku("FISH-SEICHE-A-LA-PLANCHA-EN-PERSILLADE-ENV-230G").translations.zh.name).toBe("香蒜欧芹铁板墨鱼约 230g");
    expect(itemBySku("DESSERTS-CROUSTADE-DES-MOUSQUETAIRES").translations.zh.name).toContain("Croustade des mousquetaires");
    expect(itemBySku("SOFTS-EAU-MINERALE-VITTEL-100CL").translations.zh.name).toBe("Vittel 矿泉水 100cl");
    expect(itemBySku("WINES-BOTTLES-IGP-HORGELUS-COTE-DE-GASCOGNE-CLASSIC-2023").translations.zh.name).toContain(
      "IGP Horgelus-Côte de Gascogne classic 2023"
    );
  });

  it("keeps known review debt explicit", () => {
    const englishPlaceholder = document.items.filter((item) =>
      /English translation pending/i.test(item.translations.en?.description ?? "")
    );
    const englishReview = document.items.filter((item) =>
      /English draft requires restaurant review/i.test(item.translations.en?.description ?? "")
    );
    const missingAllergens = document.items.filter((item) => (item.allergens ?? []).length === 0);
    const missingDietaryTags = document.items.filter((item) => (item.dietaryTags ?? []).length === 0);
    const dietaryTagConflicts = document.items.filter((item) => {
      const dietaryTags = item.dietaryTags ?? [];
      return dietaryTags.includes("vegetarian") && dietaryTags.some((tag) => ["beef", "pork", "chicken", "seafood"].includes(tag));
    });
    const perrier = document.items.find((item) => item.sku === "SOFTS-PERRIER-33CL");

    expect(englishPlaceholder).toHaveLength(0);
    expect(englishReview).toHaveLength(181);
    expect(missingAllergens).toHaveLength(71);
    expect(missingDietaryTags).toHaveLength(74);
    expect(dietaryTagConflicts).toHaveLength(0);
    expect(itemBySku("BURGERS-KIDS-VEGETARIEN").dietaryTags).toEqual(["vegetarian"]);
    expect(perrier?.price).toBe("3,00");
    expect(perrier?.priceCents).toBe(300);
  });

  it("does not carry forbidden integration or secret fields in menu data", () => {
    const raw = JSON.stringify(document).toLowerCase();

    expect(raw).not.toContain("stripe");
    expect(raw).not.toContain("posintegration");
    expect(raw).not.toContain("openai");
    expect(raw).not.toContain("api_key");
    expect(raw).not.toContain("secret");
    for (const item of document.items) {
      expect(Object.keys(item)).not.toContain("recommendationWeight");
      expect(Object.keys(item)).not.toContain("costCents");
      expect(Object.keys(item)).not.toContain("margin");
    }
  });
});
