import { beforeEach, describe, expect, it, vi } from "vitest";

const repo = vi.hoisted(() => ({
  findPublicMenuByRestaurantSlug: vi.fn(),
  listRecommendedItems: vi.fn(),
  findMenuItemDetail: vi.fn(),
  findMenuItemForOrderValidation: vi.fn()
}));

vi.mock("@/server/repositories/menu.repository", () => repo);

const { getPublicMenu } = await import("@/server/services/menu.service");

const activeItem = {
  id: "item-1",
  categoryId: "cat-1",
  basePriceCents: 1000,
  currency: "EUR",
  taxRate: { rate: "0.1000" },
  translations: [{ locale: "fr", name: "Soupe", description: "Soupe maison" }],
  images: [],
  isSoldOut: true,
  isRecommended: true,
  isSignature: false,
  isNew: false,
  isAlcohol: false,
  spiceLevel: 0,
  suitableForKids: true,
  suitableForSharing: false,
  recommendedServings: null,
  estimatedPrepMinutes: 10,
  allergens: [{ allergen: { code: "milk", nameFr: "Lait", nameEn: "Milk", nameZh: "乳制品", isEuMajor: true } }],
  tags: [{ tag: { code: "vegetarian", nameFr: "Vegetarien", nameEn: "Vegetarian", nameZh: "素食", kind: "diet" } }]
};

describe("menu service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    repo.listRecommendedItems.mockResolvedValue([activeItem]);
  });

  it("returns public menu with sold out marker and allergens", async () => {
    repo.findPublicMenuByRestaurantSlug.mockResolvedValue({
      id: "restaurant-1",
      slug: "demo-bistro",
      name: "Demo Bistro",
      defaultLocale: "fr",
      supportedLocales: ["fr", "en", "zh"],
      currency: "EUR",
      timezone: "Europe/Paris",
      isActive: true,
      categories: [
        {
          id: "cat-1",
          sortOrder: 1,
          translations: [{ locale: "fr", name: "Entrees", description: "Pour commencer" }],
          items: [activeItem]
        }
      ]
    });
    const menu = await getPublicMenu("demo-bistro", "en");
    expect(menu.categories[0].items[0]).toMatchObject({
      name: "Soupe",
      isSoldOut: true,
      priceCents: 1000
    });
    expect(menu.categories[0].items[0].allergens[0]).toMatchObject({ code: "milk", name: "Milk" });
  });

  it("rejects inactive restaurants", async () => {
    repo.findPublicMenuByRestaurantSlug.mockResolvedValue({ isActive: false });
    await expect(getPublicMenu("demo-bistro", "fr")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
