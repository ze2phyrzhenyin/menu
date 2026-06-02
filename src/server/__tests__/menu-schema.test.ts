import { describe, expect, it } from "vitest";
import { menuItemInputSchema } from "@/server/schemas/menu.schema";

const baseMenuItemInput = {
  categoryId: "category-1",
  basePriceCents: 2100,
  taxRateId: "tax-rate-1",
  translations: [{ locale: "fr", name: "Menu Marciac", description: "Entrée, plat et dessert au choix." }]
};

describe("menu item schema", () => {
  it("accepts structured set menu choice groups", () => {
    const parsed = menuItemInputSchema.parse({
      ...baseMenuItemInput,
      modifiers: [
        {
          name: "Entrée au choix",
          isRequired: true,
          minChoices: 1,
          maxChoices: 1,
          options: [
            { name: "Salade au chèvre", priceDeltaCents: 0, isActive: true, sortOrder: 0 },
            { name: "Rillettes de canard maison", priceDeltaCents: 0, isActive: true, sortOrder: 1 }
          ]
        }
      ]
    });

    expect(parsed.modifiers[0]).toMatchObject({
      name: "Entrée au choix",
      type: "single_choice",
      minChoices: 1,
      maxChoices: 1
    });
  });

  it("rejects choice groups with no options", () => {
    expect(() =>
      menuItemInputSchema.parse({
        ...baseMenuItemInput,
        modifiers: [{ name: "Plat au choix", options: [] }]
      })
    ).toThrow();
  });

  it("rejects choice groups where max choices is lower than min choices", () => {
    expect(() =>
      menuItemInputSchema.parse({
        ...baseMenuItemInput,
        modifiers: [
          {
            name: "Dessert au choix",
            minChoices: 2,
            maxChoices: 1,
            options: [{ name: "Panna cotta", priceDeltaCents: 0 }]
          }
        ]
      })
    ).toThrow();
  });

  it("accepts absolute and app-relative image URLs", () => {
    expect(
      menuItemInputSchema.parse({
        ...baseMenuItemInput,
        imageUrl: "https://example.invalid/menu/item.jpg"
      }).imageUrl
    ).toBe("https://example.invalid/menu/item.jpg");

    expect(
      menuItemInputSchema.parse({
        ...baseMenuItemInput,
        imageUrl: "/demo/menu/dessert-creme-brulee.jpg"
      }).imageUrl
    ).toBe("/demo/menu/dessert-creme-brulee.jpg");
  });

  it("rejects protocol-relative and invalid image URLs", () => {
    expect(() =>
      menuItemInputSchema.parse({
        ...baseMenuItemInput,
        imageUrl: "//example.invalid/menu/item.jpg"
      })
    ).toThrow();

    expect(() =>
      menuItemInputSchema.parse({
        ...baseMenuItemInput,
        imageUrl: "not-a-url"
      })
    ).toThrow();
  });
});
