import { describe, expect, it } from "vitest";
import { menuChoiceReviewFlags } from "@/lib/menu-choice-review";

describe("menu choice review flags", () => {
  it("returns no flags for a valid required set menu group", () => {
    expect(
      menuChoiceReviewFlags([
        {
          name: "Entrée au choix",
          isRequired: true,
          minChoices: 1,
          maxChoices: 1,
          options: [
            { name: "Rillettes", isActive: true, priceDeltaCents: 0 },
            { name: "Foie gras", isActive: true, priceDeltaCents: 250 }
          ]
        }
      ])
    ).toEqual([]);
  });

  it("flags required groups with no active named options", () => {
    expect(
      menuChoiceReviewFlags([
        {
          name: "Plat au choix",
          isRequired: true,
          minChoices: 1,
          maxChoices: 1,
          options: [{ name: "Confit", isActive: false, priceDeltaCents: 0 }]
        }
      ])
    ).toContain("modifier_required_options_unavailable");
  });

  it("flags invalid option structure once per issue code", () => {
    const flags = menuChoiceReviewFlags([
      {
        name: "",
        isRequired: true,
        minChoices: 2,
        maxChoices: 1,
        options: [
          { name: "", isActive: true, priceDeltaCents: -100 },
          { name: "", isActive: true, priceDeltaCents: -100 }
        ]
      }
    ]);

    expect(flags).toEqual(
      expect.arrayContaining([
        "modifier_group_name_missing",
        "modifier_max_less_than_min",
        "modifier_option_name_missing",
        "modifier_price_delta_invalid",
        "modifier_required_options_unavailable"
      ])
    );
    expect(flags.filter((flag) => flag === "modifier_option_name_missing")).toHaveLength(1);
  });
});
