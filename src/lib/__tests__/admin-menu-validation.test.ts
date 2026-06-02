import { describe, expect, it } from "vitest";
import { validateMenuChoiceDrafts } from "@/lib/admin-menu-validation";

describe("admin menu choice validation", () => {
  it("normalizes valid set menu choice groups", () => {
    const result = validateMenuChoiceDrafts([
      {
        name: " Entrée au choix ",
        type: "",
        isRequired: true,
        minChoices: 1,
        maxChoices: 1,
        options: [
          { name: " Rillettes de canard ", priceDeltaCents: 0, isActive: true },
          { name: " Foie gras ", priceDeltaCents: 250, isActive: true }
        ]
      }
    ]);

    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.normalized[0]).toMatchObject({
      name: "Entrée au choix",
      type: "single_choice",
      minChoices: 1,
      maxChoices: 1,
      options: [
        { name: "Rillettes de canard", priceDeltaCents: 0, sortOrder: 0 },
        { name: "Foie gras", priceDeltaCents: 250, sortOrder: 1 }
      ]
    });
  });

  it("rejects unnamed choice groups and options", () => {
    const result = validateMenuChoiceDrafts([
      {
        name: "",
        isRequired: true,
        minChoices: 1,
        maxChoices: 1,
        options: [{ name: "", priceDeltaCents: 0, isActive: true }]
      }
    ]);

    expect(result.ok).toBe(false);
    expect(result.errors.join(" ")).toContain("Choice group 1 needs a name");
    expect(result.errors.join(" ")).toContain("option 1 needs a name");
  });

  it("rejects invalid choice counts and missing active required options", () => {
    const result = validateMenuChoiceDrafts([
      {
        name: "Plat au choix",
        isRequired: true,
        minChoices: 2,
        maxChoices: 1,
        options: [{ name: "Confit", priceDeltaCents: 0, isActive: false }]
      }
    ]);

    expect(result.ok).toBe(false);
    expect(result.errors.join(" ")).toContain("maximum choices must be greater than or equal to minimum choices");
    expect(result.errors.join(" ")).toContain("requires at least 2 active option");
  });

  it("rejects duplicate options and negative price deltas", () => {
    const result = validateMenuChoiceDrafts([
      {
        name: "Dessert au choix",
        isRequired: true,
        minChoices: 1,
        maxChoices: 1,
        options: [
          { name: "Tarte", priceDeltaCents: 0, isActive: true },
          { name: "tarte", priceDeltaCents: -1, isActive: true }
        ]
      }
    ]);

    expect(result.ok).toBe(false);
    expect(result.errors.join(" ")).toContain('duplicate option "tarte"');
    expect(result.errors.join(" ")).toContain("valid non-negative price delta");
  });
});
