"use client";

import { useState } from "react";
import { formatCurrency } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { CartState } from "@/types/cart";
import { CartItemRow } from "@/components/cart/CartItemRow";

export function CartDrawer({
  cart,
  locale,
  onRemove,
  onQuantity,
  onNote,
  onSubmit,
  submitting,
  error
}: {
  cart: CartState;
  locale: string;
  onRemove(menuItemId: string): void;
  onQuantity(menuItemId: string, quantity: number): void;
  onNote(menuItemId: string, note: string): void;
  onSubmit(): void;
  submitting: boolean;
  error?: string | null;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="cart-bar">
      {open ? (
        <section className="cart-panel">
          <div className="cart-panel-header">
            <div>
              <p className="eyebrow">{t(locale, "table")} {cart.tableCode}</p>
              <h2>{t(locale, "cart")}</h2>
            </div>
            <button className="secondary-button" type="button" onClick={() => setOpen(false)}>
              {t(locale, "close")}
            </button>
          </div>
          {cart.items.length === 0 ? <p className="muted">{t(locale, "cartEmpty")}</p> : null}
          {cart.items.map((item) => (
            <CartItemRow
              item={item}
              key={item.cartLineId}
              locale={locale}
              onRemove={onRemove}
              onQuantity={onQuantity}
              onNote={onNote}
            />
          ))}
          <div className="total-row">
            <span>{t(locale, "subtotal")}</span>
            <strong>{formatCurrency(cart.subtotalCents, cart.items[0]?.currency ?? "EUR", locale)}</strong>
          </div>
          <div className="total-row">
            <span>{t(locale, "tax")}</span>
            <strong>{formatCurrency(cart.taxEstimateCents, cart.items[0]?.currency ?? "EUR", locale)}</strong>
          </div>
          <div className="total-row">
            <span>{t(locale, "total")}</span>
            <strong>{formatCurrency(cart.grandTotalCents, cart.items[0]?.currency ?? "EUR", locale)}</strong>
          </div>
          <p className="guest-payment-note">
            <strong>{t(locale, "payAtRestaurantNotice")}</strong>
            <span>{t(locale, "noOnlinePaymentNotice")}</span>
          </p>
          {error ? <p className="danger-text">{error}</p> : null}
          <button className="primary-button" type="button" disabled={cart.items.length === 0 || submitting} onClick={onSubmit}>
            {submitting ? t(locale, "submittingOrder") : t(locale, "submitOrder")}
          </button>
        </section>
      ) : (
        <button className="cart-toggle" type="button" onClick={() => setOpen(true)}>
          <span>{t(locale, "cart")} ({cart.items.length})</span>
          <strong>{formatCurrency(cart.grandTotalCents, cart.items[0]?.currency ?? "EUR", locale)}</strong>
        </button>
      )}
    </div>
  );
}
