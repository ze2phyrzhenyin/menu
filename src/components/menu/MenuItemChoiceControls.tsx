"use client";

import type { CartModifier } from "@/types/cart";
import type { PublicMenuModifierDTO } from "@/types/public-menu";

export type MenuItemChoiceSelections = Record<string, string>;

export function buildDefaultChoiceSelections(modifiers: PublicMenuModifierDTO[]): MenuItemChoiceSelections {
  return Object.fromEntries(
    modifiers
      .filter((modifier) => modifier.maxChoices === 1 && modifier.options.length > 0)
      .map((modifier) => [modifier.id, modifier.options[0].id])
  );
}

export function selectedCartModifiers(
  modifiers: PublicMenuModifierDTO[],
  selections: MenuItemChoiceSelections
): CartModifier[] {
  return modifiers.flatMap((modifier) => {
    const selectedId = selections[modifier.id];
    const option = modifier.options.find((candidate) => candidate.id === selectedId);
    return option
      ? [
          {
            modifierOptionId: option.id,
            name: `${modifier.name}: ${option.name}`,
            priceDeltaCents: option.priceDeltaCents
          }
        ]
      : [];
  });
}

export function selectedChoiceSummary(modifiers: PublicMenuModifierDTO[], selections: MenuItemChoiceSelections) {
  return modifiers.flatMap((modifier) => {
    const selectedId = selections[modifier.id];
    const option = modifier.options.find((candidate) => candidate.id === selectedId);
    return option ? [{ modifierName: modifier.name, optionName: option.name }] : [];
  });
}

export function choicesAreComplete(modifiers: PublicMenuModifierDTO[], selections: MenuItemChoiceSelections): boolean {
  return modifiers.every((modifier) => {
    if (!modifier.isRequired || modifier.minChoices <= 0) return true;
    return Boolean(selections[modifier.id]);
  });
}

export function MenuItemChoiceControls({
  modifiers,
  selections,
  onChange
}: {
  modifiers: PublicMenuModifierDTO[];
  selections: MenuItemChoiceSelections;
  onChange(modifierId: string, optionId: string): void;
}) {
  if (modifiers.length === 0) return null;
  return (
    <div className="combo-choice-list" aria-label="Menu choices">
      {modifiers.map((modifier) => (
        <fieldset className="combo-choice-field" key={modifier.id}>
          <legend>{modifier.name}</legend>
          <div className="combo-choice-options">
            {modifier.options.map((option) => (
              <button
                aria-pressed={selections[modifier.id] === option.id}
                className="combo-choice-option"
                key={option.id}
                type="button"
                onClick={() => onChange(modifier.id, option.id)}
              >
                <span>{option.name}</span>
                {option.priceDeltaCents ? <small>+{(option.priceDeltaCents / 100).toFixed(2)} EUR</small> : null}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
