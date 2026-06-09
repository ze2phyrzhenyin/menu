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

export function MenuItemDetailSheet({
  item,
  locale,
  onClose,
  onAdd
}: {
  item: PublicMenuItemDTO;
  locale: string;
  onClose(): void;
  onAdd(item: PublicMenuItemDTO, quantity: number, note: string, selectedModifiers?: CartModifier[]): void;
}) {
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [selections, setSelections] = useState(() => buildDefaultChoiceSelections(item.modifiers));
  const selectedModifiers = useMemo(() => selectedCartModifiers(item.modifiers, selections), [item.modifiers, selections]);
  const choiceSummary = useMemo(() => selectedChoiceSummary(item.modifiers, selections), [item.modifiers, selections]);
  const selectedPriceCents = useMemo(
    () => item.priceCents + selectedModifiers.reduce((sum, modifier) => sum + modifier.priceDeltaCents, 0),
    [item.priceCents, selectedModifiers]
  );
  const choicesComplete = choicesAreComplete(item.modifiers, selections);
  return (
    <div className="detail-backdrop" role="dialog" aria-modal="true">
      <section className="detail-sheet">
        <div className="detail-header">
          <button className="secondary-button" type="button" onClick={onClose}>
            {t(locale, "close")}
          </button>
          <strong className="menu-price">{formatCurrency(selectedPriceCents, item.currency, locale)}</strong>
        </div>
        <div
          className="detail-image"
          aria-hidden
          style={item.imageUrl ? { backgroundImage: `url(${item.imageUrl})` } : undefined}
        >
          {item.imageUrl ? null : item.name.slice(0, 1)}
        </div>
        <div className="detail-title-row">
          <div>
            <h2>{item.name}</h2>
            {item.highlights ? <p className="menu-kicker">{item.highlights}</p> : null}
          </div>
          {item.isSoldOut ? <span className="badge badge-danger">{t(locale, "soldOut")}</span> : null}
        </div>
        <p className="detail-description">{item.description}</p>
        {item.recommendationReason ? <p className="recommendation-note">{item.recommendationReason}</p> : null}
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
        <label className="field-label">
          {t(locale, "quantity")}
          <input
            className="note-input"
            min={1}
            max={20}
            type="number"
            value={quantity}
            onChange={(event) => setQuantity(Number(event.target.value))}
          />
        </label>
        <label className="field-label">
          {t(locale, "note")}
          <textarea className="note-input" value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} />
        </label>
        <button
          className="primary-button"
          type="button"
          disabled={item.isSoldOut || !choicesComplete}
          onClick={() => onAdd(item, quantity, note, selectedModifiers)}
        >
          {item.isSoldOut ? t(locale, "soldOut") : t(locale, "addToCart")}
        </button>
      </section>
    </div>
  );
}
