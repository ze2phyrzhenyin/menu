"use client";

import { formatCurrency } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { CartItem } from "@/types/cart";

export function CartItemRow({
  item,
  locale,
  onRemove,
  onQuantity,
  onNote
}: {
  item: CartItem;
  locale: string;
  onRemove(menuItemId: string): void;
  onQuantity(menuItemId: string, quantity: number): void;
  onNote(menuItemId: string, note: string): void;
}) {
  const modifierDeltaCents = item.selectedModifiers.reduce((sum, modifier) => sum + modifier.priceDeltaCents, 0);
  const unitTotalCents = item.unitPriceCents + modifierDeltaCents;
  return (
    <div className="cart-row">
      <div className="cart-row-head">
        <div>
          <h3>{item.name}</h3>
          <p className="muted">
            {formatCurrency(unitTotalCents, item.currency, locale)}
            {modifierDeltaCents > 0 ? ` - ${formatCurrency(modifierDeltaCents, item.currency, locale)} ${t(locale, "selectedChoices")}` : ""}
          </p>
        </div>
        <strong>{formatCurrency(unitTotalCents * item.quantity, item.currency, locale)}</strong>
      </div>
      {item.selectedModifiers.length > 0 ? (
        <ul className="cart-modifier-list">
          {item.selectedModifiers.map((modifier) => (
            <li key={modifier.modifierOptionId}>
              {modifier.name}
              {modifier.priceDeltaCents > 0 ? ` +${formatCurrency(modifier.priceDeltaCents, item.currency, locale)}` : ""}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="quantity-row">
        <button type="button" onClick={() => onQuantity(item.cartLineId, item.quantity - 1)} disabled={item.quantity <= 1}>
          -
        </button>
        <strong>{item.quantity}</strong>
        <button type="button" onClick={() => onQuantity(item.cartLineId, item.quantity + 1)}>
          +
        </button>
        <button className="secondary-button" type="button" onClick={() => onRemove(item.cartLineId)}>
          {t(locale, "remove")}
        </button>
      </div>
      <textarea
        className="note-input"
        value={item.note ?? ""}
        placeholder={t(locale, "note")}
        maxLength={500}
        onChange={(event) => onNote(item.cartLineId, event.target.value)}
      />
    </div>
  );
}
