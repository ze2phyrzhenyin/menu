"use client";

import { useMemo, useState } from "react";
import { formatCurrency } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { CartModifier } from "@/types/cart";
import type { PublicMenuItemDTO } from "@/types/public-menu";
import { AllergenBadges } from "@/components/menu/AllergenBadges";
import { DietaryTagBadges } from "@/components/menu/DietaryTagBadges";
import {
  buildDefaultChoiceSelections,
  choicesAreComplete,
  MenuItemChoiceControls,
  selectedCartModifiers,
  selectedChoiceSummary
} from "@/components/menu/MenuItemChoiceControls";

export function MenuItemCard({
  item,
  locale,
  onViewDetails,
  onAdd
}: {
  item: PublicMenuItemDTO;
  locale: string;
  onViewDetails(item: PublicMenuItemDTO): void;
  onAdd(item: PublicMenuItemDTO, quantity?: number, note?: string, selectedModifiers?: CartModifier[]): void;
}) {
  const [selections, setSelections] = useState(() => buildDefaultChoiceSelections(item.modifiers));
  const selectedModifiers = useMemo(() => selectedCartModifiers(item.modifiers, selections), [item.modifiers, selections]);
  const choiceSummary = useMemo(() => selectedChoiceSummary(item.modifiers, selections), [item.modifiers, selections]);
  const selectedPriceCents = useMemo(
    () => item.priceCents + selectedModifiers.reduce((sum, modifier) => sum + modifier.priceDeltaCents, 0),
    [item.priceCents, selectedModifiers]
  );
  const choicesComplete = choicesAreComplete(item.modifiers, selections);

  const cardClassName = [
    "menu-card",
    item.modifiers.length > 0 ? "menu-card-has-choices" : "",
    item.isSoldOut ? "menu-card-sold-out" : ""
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article className={cardClassName}>
      <div
        className="item-image"
        aria-hidden
        style={item.imageUrl ? { backgroundImage: `url(${item.imageUrl})` } : undefined}
      >
        {item.imageUrl ? null : item.name.slice(0, 1)}
      </div>
      <div className="menu-card-body">
        <div className="menu-card-title-row">
          <h3>{item.name}</h3>
          <strong className="menu-price">{formatCurrency(selectedPriceCents, item.currency, locale)}</strong>
        </div>
        <p className="menu-description">{item.description}</p>
        <div className="badge-row menu-card-badges">
          {item.isSignature ? <span className="badge badge-ink">{t(locale, "signature")}</span> : null}
          {item.isNew ? <span className="badge badge-blue">{t(locale, "new")}</span> : null}
          {item.spiceLevel > 0 ? <span className="badge">{t(locale, "spicyLevel")} {item.spiceLevel}/5</span> : null}
          {item.isSoldOut ? <span className="badge badge-danger">{t(locale, "soldOut")}</span> : null}
        </div>
        <AllergenBadges allergens={item.allergens} />
        <DietaryTagBadges tags={item.dietaryTags} />
        <MenuItemChoiceControls
          modifiers={item.modifiers}
          selections={selections}
          onChange={(modifierId, optionId) => setSelections((current) => ({ ...current, [modifierId]: optionId }))}
        />
        {choiceSummary.length > 0 ? (
          <p className="combo-choice-summary" data-testid="combo-choice-summary">
            <span>{t(locale, "selectedChoices")}</span>{" "}
            {choiceSummary.map((choice) => `${choice.modifierName}: ${choice.optionName}`).join(" · ")}
          </p>
        ) : null}
        <div className="card-actions">
          <button className="secondary-button" type="button" onClick={() => onViewDetails(item)}>
            {t(locale, "viewDetails")}
          </button>
          <button
            className="primary-button"
            type="button"
            onClick={() => onAdd(item, 1, "", selectedModifiers)}
            disabled={item.isSoldOut || !choicesComplete}
          >
            {item.isSoldOut ? t(locale, "soldOut") : t(locale, "addToCart")}
          </button>
        </div>
      </div>
    </article>
  );
}
