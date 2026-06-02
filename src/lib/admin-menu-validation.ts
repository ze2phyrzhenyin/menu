export type MenuChoiceOptionDraft = {
  name: string;
  priceDeltaCents: number;
  isActive: boolean;
};

export type MenuChoiceGroupDraft = {
  name: string;
  type?: string;
  isRequired: boolean;
  minChoices: number;
  maxChoices: number;
  options: MenuChoiceOptionDraft[];
};

export type NormalizedMenuChoiceOption = {
  name: string;
  priceDeltaCents: number;
  isActive: boolean;
  sortOrder: number;
};

export type NormalizedMenuChoiceGroup = {
  name: string;
  type: string;
  isRequired: boolean;
  minChoices: number;
  maxChoices: number;
  options: NormalizedMenuChoiceOption[];
};

export function normalizeMenuChoiceDrafts(groups: MenuChoiceGroupDraft[]) {
  return groups.map((group) => ({
    name: group.name.trim(),
    type: group.type?.trim() || "single_choice",
    isRequired: group.isRequired,
    minChoices: group.minChoices,
    maxChoices: group.maxChoices,
    options: group.options.map((option, index) => ({
      name: option.name.trim(),
      priceDeltaCents: option.priceDeltaCents,
      isActive: option.isActive,
      sortOrder: index
    }))
  }));
}

export function validateMenuChoiceDrafts(groups: MenuChoiceGroupDraft[]) {
  const normalized = normalizeMenuChoiceDrafts(groups);
  const errors: string[] = [];

  normalized.forEach((group, groupIndex) => {
    const label = group.name || `choice group ${groupIndex + 1}`;
    if (!group.name) {
      errors.push(`Choice group ${groupIndex + 1} needs a name.`);
    }
    if (!Number.isInteger(group.minChoices) || group.minChoices < 0) {
      errors.push(`${label} needs a valid minimum choice count.`);
    }
    if (!Number.isInteger(group.maxChoices) || group.maxChoices < 1) {
      errors.push(`${label} needs a valid maximum choice count.`);
    }
    if (group.maxChoices < group.minChoices) {
      errors.push(`${label} maximum choices must be greater than or equal to minimum choices.`);
    }
    if (group.options.length === 0) {
      errors.push(`${label} needs at least one option.`);
    }

    const seenOptionNames = new Set<string>();
    group.options.forEach((option, optionIndex) => {
      const optionLabel = `${label} option ${optionIndex + 1}`;
      const normalizedName = option.name.toLocaleLowerCase("fr");
      if (!option.name) {
        errors.push(`${optionLabel} needs a name.`);
      } else if (seenOptionNames.has(normalizedName)) {
        errors.push(`${label} has duplicate option "${option.name}".`);
      }
      seenOptionNames.add(normalizedName);
      if (!Number.isInteger(option.priceDeltaCents) || option.priceDeltaCents < 0) {
        errors.push(`${optionLabel} needs a valid non-negative price delta.`);
      }
    });

    const activeOptionCount = group.options.filter((option) => option.isActive && option.name).length;
    if (group.isRequired && group.minChoices > 0 && activeOptionCount < group.minChoices) {
      errors.push(`${label} requires at least ${group.minChoices} active option(s).`);
    }
  });

  return {
    ok: errors.length === 0,
    errors,
    normalized
  };
}
