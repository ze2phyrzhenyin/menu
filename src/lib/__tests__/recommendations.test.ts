import { describe, expect, it } from "vitest";
import { buildStructuredRecommendation, normalizeRecommendationInput } from "@/lib/recommendations";
import type { PublicMenuDTO, PublicMenuItemDTO } from "@/types/public-menu";

function item(input: Partial<PublicMenuItemDTO> & Pick<PublicMenuItemDTO, "id" | "name" | "priceCents">): PublicMenuItemDTO {
  return {
    id: input.id,
    categoryId: input.categoryId ?? "mains",
    name: input.name,
    description: input.description ?? "",
    highlights: null,
    recommendationReason: null,
    imageUrl: null,
    imageAlt: null,
    priceCents: input.priceCents,
    currency: "EUR",
    taxRate: "0.1000",
    isSoldOut: input.isSoldOut ?? false,
    isRecommended: input.isRecommended ?? false,
    isSignature: input.isSignature ?? false,
    isNew: false,
    isAlcohol: input.isAlcohol ?? false,
    spiceLevel: input.spiceLevel ?? 0,
    suitableForKids: input.suitableForKids ?? false,
    suitableForSharing: input.suitableForSharing ?? false,
    recommendedServings: input.recommendedServings ?? null,
    estimatedPrepMinutes: null,
    allergens: input.allergens ?? [],
    dietaryTags: input.dietaryTags ?? [],
    modifiers: input.modifiers ?? []
  };
}

const menu: PublicMenuDTO = {
  restaurant: {
    id: "restaurant-1",
    slug: "demo-bistro",
    name: "Demo Bistro",
    defaultLocale: "fr",
    supportedLocales: ["fr", "en", "zh"],
    currency: "EUR",
    timezone: "Europe/Paris"
  },
  categories: [
    {
      id: "mains",
      name: "Mains",
      sortOrder: 1,
      items: [
        item({
          id: "duck",
          name: "Signature duck",
          priceCents: 1800,
          isSignature: true,
          isRecommended: true,
          suitableForSharing: true,
          recommendedServings: 2,
          allergens: [{ code: "milk", name: "Milk", isEuMajor: true }],
          dietaryTags: [{ code: "signature", name: "Signature", kind: "badge" }]
        }),
        item({
          id: "pork",
          name: "Pork stew",
          priceCents: 1700,
          dietaryTags: [{ code: "pork", name: "Pork", kind: "protein" }]
        }),
        item({
          id: "hot-beef",
          name: "Very spicy beef",
          priceCents: 1600,
          spiceLevel: 4,
          dietaryTags: [{ code: "beef", name: "Beef", kind: "protein" }]
        }),
        item({
          id: "salad",
          name: "Garden salad",
          priceCents: 900,
          allergens: [{ code: "mustard", name: "Mustard", isEuMajor: true }],
          dietaryTags: [{ code: "vegetarian", name: "Vegetarian", kind: "diet" }]
        }),
        item({
          id: "cilantro-salad",
          name: "Cilantro salad",
          priceCents: 800,
          dietaryTags: [
            { code: "vegetarian", name: "Vegetarian", kind: "diet" },
            { code: "cilantro", name: "Cilantro", kind: "ingredient" }
          ]
        }),
        item({
          id: "shellfish",
          name: "Shellfish platter",
          priceCents: 1500,
          allergens: [
            { code: "crustaceans", name: "Crustaceans", isEuMajor: true },
            { code: "molluscs", name: "Molluscs", isEuMajor: true }
          ],
          dietaryTags: [{ code: "seafood", name: "Seafood", kind: "protein" }]
        }),
        item({
          id: "vegetables",
          name: "Seasonal vegetables",
          priceCents: 700,
          allergens: [{ code: "celery", name: "Celery", isEuMajor: true }],
          dietaryTags: [{ code: "vegan", name: "Vegan", kind: "diet" }]
        }),
        item({ id: "sold-out", name: "Sold out soup", priceCents: 600, isSoldOut: true }),
        item({ id: "wine", name: "House wine", priceCents: 500, isAlcohol: true })
      ]
    }
  ],
  recommendedItems: []
};

describe("structured recommendations", () => {
  it("normalizes Chinese free text into supported recommendation criteria", () => {
    const criteria = normalizeRecommendationInput({
      restaurantSlug: "demo-bistro",
      locale: "zh",
      text: "我们两个人，预算 45 欧，不吃猪肉，不要太辣，想吃特色菜。"
    });

    expect(criteria.peopleCount).toBe(2);
    expect(criteria.budgetCents).toBe(4500);
    expect(criteria.avoid).toContain("pork");
    expect(criteria.avoid).toContain("very_spicy");
    expect(criteria.maxSpiceLevel).toBe(1);
    expect(criteria.preferences).toContain("signature");
    expect(criteria.language).toBe("zh");
  });

  it("treats not-too-spicy text as a mild-spice preference, not a no-spice ban", () => {
    const criteria = normalizeRecommendationInput({
      restaurantSlug: "demo-bistro",
      locale: "en",
      text: "Two people, budget 45, no pork, not too spicy, signature dishes."
    });

    expect(criteria.budgetCents).toBe(4500);
    expect(criteria.avoid).toContain("pork");
    expect(criteria.avoid).not.toContain("spicy");
    expect(criteria.maxSpiceLevel).toBe(1);
    expect(criteria.preferences).toContain("not_too_spicy");
  });

  it("normalizes ingredient exclusions and shellfish-style restrictions into structured filters", () => {
    const criteria = normalizeRecommendationInput({
      restaurantSlug: "demo-bistro",
      locale: "en",
      text: "Two people, budget 45 euro, no cilantro, no garlic, no onion, no shellfish."
    });

    expect(criteria.avoid).toEqual(expect.arrayContaining(["cilantro", "garlic", "onion"]));
    expect(criteria.avoidAllergens).toEqual(expect.arrayContaining(["crustaceans", "molluscs"]));
    expect(criteria.unsupportedAvoidTerms).toEqual([]);
  });

  it("filters newly supported ingredient exclusions when menu items are tagged", () => {
    const baseline = buildStructuredRecommendation(menu, {
      restaurantSlug: "demo-bistro",
      locale: "zh",
      text: "我们两个人，预算 45 欧，不吃猪肉。"
    });
    const response = buildStructuredRecommendation(menu, {
      restaurantSlug: "demo-bistro",
      locale: "zh",
      text: "我们两个人，预算 45 欧，不吃香菜，不吃猪肉。"
    });

    expect(response.criteria.avoid).toContain("pork");
    expect(response.criteria.avoid).toContain("cilantro");
    expect(response.criteria.unsupportedAvoidTerms).toEqual([]);
    expect(response.warnings).toEqual([]);

    const baselineIds = baseline.plans.flatMap((plan) => plan.items.map((planItem) => planItem.menuItemId));
    const recommendedIds = response.plans.flatMap((plan) => plan.items.map((planItem) => planItem.menuItemId));
    expect(baselineIds).toContain("cilantro-salad");
    expect(recommendedIds).not.toContain("cilantro-salad");
  });

  it("builds plans only from eligible real menu items and localized explanation text", () => {
    const response = buildStructuredRecommendation(menu, {
      restaurantSlug: "demo-bistro",
      locale: "zh",
      text: "我们两个人，预算 45 欧，不吃猪肉，不要太辣，想吃特色菜。"
    });

    expect(response.plans.length).toBeGreaterThanOrEqual(1);
    expect(response.plans.length).toBeLessThanOrEqual(3);
    expect(response.plans[0].reason).toContain("适合 2 人");
    expect(response.plans[0].totalCents).toBeLessThanOrEqual(4500);

    const recommendedIds = response.plans.flatMap((plan) => plan.items.map((planItem) => planItem.menuItemId));
    expect(recommendedIds).toContain("duck");
    expect(recommendedIds).not.toContain("pork");
    expect(recommendedIds).not.toContain("hot-beef");
    expect(recommendedIds).not.toContain("sold-out");
    expect(recommendedIds).not.toContain("wine");
  });

  it("uses selected default modifiers when required choices exist", () => {
    const response = buildStructuredRecommendation(
      {
        ...menu,
        categories: [
          {
            ...menu.categories[0],
            items: [
              item({
                id: "set-menu",
                name: "Lunch set",
                priceCents: 2000,
                isSignature: true,
                modifiers: [
                  {
                    id: "dessert",
                    name: "Dessert",
                    type: "single",
                    isRequired: true,
                    minChoices: 1,
                    maxChoices: 1,
                    options: [{ id: "cake", name: "Cake", priceDeltaCents: 200, isActive: true, sortOrder: 1 }]
                  }
                ]
              }),
              ...menu.categories[0].items
            ]
          }
        ]
      },
      { restaurantSlug: "demo-bistro", locale: "en", peopleCount: 2, budgetCents: 5000, preferences: ["signature"] }
    );

    const setMenu = response.plans.flatMap((plan) => plan.items).find((planItem) => planItem.menuItemId === "set-menu");
    expect(setMenu?.unitPriceCents).toBe(2200);
    expect(setMenu?.selectedModifiers).toEqual([{ modifierOptionId: "cake", name: "Dessert: Cake", priceDeltaCents: 200 }]);
  });

  it("prioritizes a vegetable-like item when requested", () => {
    const response = buildStructuredRecommendation(menu, {
      restaurantSlug: "demo-bistro",
      locale: "en",
      peopleCount: 2,
      budgetCents: 4500,
      preferences: ["signature", "vegetable"]
    });

    expect(response.plans[0].items.some((planItem) => planItem.menuItemId === "salad" || planItem.menuItemId === "vegetables")).toBe(true);
  });

  it("returns a localized no-plan warning when the budget is too low", () => {
    const response = buildStructuredRecommendation(menu, {
      restaurantSlug: "demo-bistro",
      locale: "zh",
      text: "我们两个人，预算 1 欧，想吃特色菜。"
    });

    expect(response.criteria.budgetCents).toBe(100);
    expect(response.plans).toEqual([]);
    expect(response.warnings).toContain("没有找到符合这些条件的组合。");
  });

  it("returns no plans when structured restrictions exclude every eligible dish", () => {
    const response = buildStructuredRecommendation(menu, {
      restaurantSlug: "demo-bistro",
      locale: "en",
      peopleCount: 2,
      budgetCents: 5000,
      avoid: ["pork", "beef", "cilantro"],
      avoidAllergens: ["milk", "mustard", "celery", "crustaceans", "molluscs"]
    });

    expect(response.plans).toEqual([]);
    expect(response.warnings).toContain("No compatible set was found for these criteria.");
  });

  it("snapshots localized explanation and warning copy for first-version recommendation UX", () => {
    const unsupportedTexts = {
      fr: "Nous sommes deux, budget 45 EUR, sans fruit dragon.",
      en: "Two people, budget 45 euro, no dragon fruit.",
      zh: "我们两个人，预算45欧，不吃火龙果。"
    } as const;
    const snapshot = (["fr", "en", "zh"] as const).map((locale) => ({
      locale,
      reason: buildStructuredRecommendation(menu, {
        restaurantSlug: "demo-bistro",
        locale,
        peopleCount: 2,
        budgetCents: 4500,
        preferences: ["signature"],
        maxSpiceLevel: 1
      }).plans[0]?.reason,
      unsupportedRestrictionWarning: buildStructuredRecommendation(menu, {
        restaurantSlug: "demo-bistro",
        locale,
        text: unsupportedTexts[locale]
      }).warnings[0],
      noPlanWarning: buildStructuredRecommendation(menu, {
        restaurantSlug: "demo-bistro",
        locale,
        peopleCount: 2,
        budgetCents: 100,
        preferences: ["signature"]
      }).warnings[0]
    }));

    expect(snapshot).toMatchInlineSnapshot(`
      [
        {
          "locale": "fr",
          "noPlanWarning": "Aucune combinaison compatible n'a ete trouvee avec ces criteres.",
          "reason": "pour 2 personnes, dans votre budget, avec une selection signature, et un niveau epice limite.",
          "unsupportedRestrictionWarning": "Certains ingredients saisis ne sont pas encore filtres automatiquement.",
        },
        {
          "locale": "en",
          "noPlanWarning": "No compatible set was found for these criteria.",
          "reason": "for 2 people, within your budget, with a signature pick, and limited spice level.",
          "unsupportedRestrictionWarning": "Some typed ingredient exclusions are not automatically guaranteed yet.",
        },
        {
          "locale": "zh",
          "noPlanWarning": "没有找到符合这些条件的组合。",
          "reason": "适合 2 人, 控制在预算内, 包含招牌选择, 并控制辣度.",
          "unsupportedRestrictionWarning": "部分手动输入的食材忌口暂时不能自动保证。",
        },
      ]
    `);
  });
});
