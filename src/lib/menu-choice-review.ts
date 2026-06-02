export type MenuChoiceReviewOption = {
  name: string;
  isActive: boolean;
  priceDeltaCents: number;
};

export type MenuChoiceReviewModifier = {
  name: string;
  isRequired: boolean;
  minChoices: number;
  maxChoices: number;
  options: MenuChoiceReviewOption[];
};

export function menuChoiceReviewFlags(modifiers: MenuChoiceReviewModifier[] = []): string[] {
  const flags: string[] = [];

  modifiers.forEach((modifier) => {
    const groupName = modifier.name.trim();
    if (!groupName) flags.push("modifier_group_name_missing");
    if (!Number.isInteger(modifier.minChoices) || modifier.minChoices < 0) flags.push("modifier_min_choices_invalid");
    if (!Number.isInteger(modifier.maxChoices) || modifier.maxChoices < 1) flags.push("modifier_max_choices_invalid");
    if (modifier.maxChoices < modifier.minChoices) flags.push("modifier_max_less_than_min");
    if (modifier.options.length === 0) flags.push("modifier_options_missing");

    const optionNames = new Set<string>();
    modifier.options.forEach((option) => {
      const optionName = option.name.trim();
      const optionKey = optionName.toLocaleLowerCase("fr");
      if (!optionName) flags.push("modifier_option_name_missing");
      if (optionName && optionNames.has(optionKey)) flags.push("modifier_option_duplicate");
      optionNames.add(optionKey);
      if (!Number.isInteger(option.priceDeltaCents) || option.priceDeltaCents < 0) flags.push("modifier_price_delta_invalid");
    });

    const activeOptionCount = modifier.options.filter((option) => option.isActive && option.name.trim()).length;
    if (modifier.isRequired && modifier.minChoices > 0 && activeOptionCount < modifier.minChoices) {
      flags.push("modifier_required_options_unavailable");
    }
  });

  return [...new Set(flags)];
}
