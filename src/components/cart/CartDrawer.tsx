"use client";

import { useEffect, useRef, useState } from "react";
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
  notice,
  error
}: {
  cart: CartState;
  locale: string;
  onRemove(menuItemId: string): void;
  onQuantity(menuItemId: string, quantity: number): void;
  onNote(menuItemId: string, note: string): void;
  onSubmit(): void;
  submitting: boolean;
  notice?: string | null;
  error?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [cartPulse, setCartPulse] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousItemCount = useRef(cart.items.length);

  useEffect(() => {
    if (cart.items.length !== previousItemCount.current) {
      previousItemCount.current = cart.items.length;
      setCartPulse(true);
      if (pulseTimer.current) clearTimeout(pulseTimer.current);
      pulseTimer.current = setTimeout(() => setCartPulse(false), 240);
    }
  }, [cart.items.length]);

  useEffect(() => {
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
      if (pulseTimer.current) clearTimeout(pulseTimer.current);
    };
  }, []);

  function closePanel() {
    setClosing(true);
    if (closeTimer.current) clearTimeout(closeTimer.current);
    const closeDelay = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 0 : 180;
    closeTimer.current = setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, closeDelay);
  }

  function openPanel() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setClosing(false);
    setOpen(true);
  }

  return (
    <div className="cart-bar">
      {open ? (
        <section className={`cart-panel ${closing ? "cart-panel-closing" : "cart-panel-open"}`}>
          <div className="cart-panel-header">
            <div>
              <p className="eyebrow">{t(locale, "table")} {cart.tableCode}</p>
              <h2>{t(locale, "cart")}</h2>
            </div>
            <button className="secondary-button" type="button" onClick={closePanel}>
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
          {notice ? <p className="notice">{notice}</p> : null}
          {error ? <p className="danger-text">{error}</p> : null}
          <button className="primary-button cart-submit-button" type="button" disabled={cart.items.length === 0 || submitting} onClick={onSubmit}>
            {submitting ? t(locale, "submittingOrder") : t(locale, "submitOrder")}
          </button>
        </section>
      ) : (
        <button className={`cart-toggle ${cartPulse ? "cart-toggle-pulse" : ""}`} type="button" aria-expanded={open} onClick={openPanel}>
          <span className="cart-toggle-copy">
            <span>{t(locale, "table")} {cart.tableCode}</span>
            <strong>{t(locale, "cart")} - {cart.items.length} {t(locale, "items")}</strong>
          </span>
          <strong className="cart-toggle-total">{formatCurrency(cart.grandTotalCents, cart.items[0]?.currency ?? "EUR", locale)}</strong>
        </button>
      )}
    </div>
  );
}
