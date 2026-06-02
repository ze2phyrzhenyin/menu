import { describe, expect, it } from "vitest";
import {
  buildDefaultChoiceSelections,
  choicesAreComplete,
  selectedCartModifiers,
  selectedChoiceSummary
} from "@/components/menu/MenuItemChoiceControls";
import type { PublicMenuModifierDTO } from "@/types/public-menu";

const comboModifiers: PublicMenuModifierDTO[] = [
  {
    id: "starter-choice",
    name: "Entrée au choix",
    type: "single_choice",
    isRequired: true,
    minChoices: 1,
    maxChoices: 1,
    options: [
      { id: "starter-salad", name: "Salade au chèvre", priceDeltaCents: 0, isActive: true, sortOrder: 0 },
      { id: "starter-rillettes", name: "Rillettes de canard maison", priceDeltaCents: 0, isActive: true, sortOrder: 1 }
    ]
  },
  {
    id: "main-choice",
    name: "Plat au choix",
    type: "single_choice",
    isRequired: true,
    minChoices: 1,
    maxChoices: 1,
    options: [{ id: "main-confit", name: "Confit de canard maison", priceDeltaCents: 0, isActive: true, sortOrder: 0 }]
  }
];

describe("menu item choice controls", () => {
  it("defaults each combo group to its first option", () => {
    expect(buildDefaultChoiceSelections(comboModifiers)).toEqual({
      "starter-choice": "starter-salad",
      "main-choice": "main-confit"
    });
  });

  it("maps selected options to cart modifiers with group labels", () => {
    expect(
      selectedCartModifiers(comboModifiers, {
        "starter-choice": "starter-rillettes",
        "main-choice": "main-confit"
      })
    ).toEqual([
      {
        modifierOptionId: "starter-rillettes",
        name: "Entrée au choix: Rillettes de canard maison",
        priceDeltaCents: 0
      },
      {
        modifierOptionId: "main-confit",
        name: "Plat au choix: Confit de canard maison",
        priceDeltaCents: 0
      }
    ]);
  });

  it("requires required combo groups to be selected", () => {
    expect(choicesAreComplete(comboModifiers, { "starter-choice": "starter-salad" })).toBe(false);
  });

  it("builds a readable selected choice summary for direct card selection", () => {
    expect(
      selectedChoiceSummary(comboModifiers, {
        "starter-choice": "starter-rillettes",
        "main-choice": "main-confit"
      })
    ).toEqual([
      { modifierName: "Entrée au choix", optionName: "Rillettes de canard maison" },
      { modifierName: "Plat au choix", optionName: "Confit de canard maison" }
    ]);
  });
});
