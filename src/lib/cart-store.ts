"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { calculateLineTotal, calculateOrderTotals } from "@/lib/pricing";
import type { CartItem, CartMenuItemInput, CartModifier, CartState } from "@/types/cart";

export function buildCartStorageKey(restaurantSlug: string, tableCode: string, sessionToken: string) {
  return `smart-menu-cart:${restaurantSlug}:${tableCode}:${sessionToken}`;
}

export function buildCartLineId(menuItemId: string, selectedModifiers: CartModifier[] = []) {
  const selection = selectedModifiers
    .map((modifier) => modifier.modifierOptionId)
    .sort()
    .join(",");
  return selection ? `${menuItemId}::${selection}` : menuItemId;
}

export function calculateCartTotals(items: CartItem[]) {
  const lines = items.map((item) =>
    calculateLineTotal({
      unitPriceCents: item.unitPriceCents + item.selectedModifiers.reduce((sum, modifier) => sum + modifier.priceDeltaCents, 0),
      quantity: item.quantity,
      taxRate: item.taxRate ?? "0.0000"
    })
  );
  const totals = calculateOrderTotals({ lines });
  return {
    subtotalCents: totals.subtotalCents,
    taxEstimateCents: totals.taxTotalCents,
    grandTotalCents: totals.grandTotalCents
  };
}

export function addCartItem(items: CartItem[], item: CartMenuItemInput, selectedModifiers: CartModifier[] = []): CartItem[] {
  if (item.isSoldOut) {
    throw new Error("SOLD_OUT");
  }
  const cartLineId = buildCartLineId(item.id, selectedModifiers);
  const existing = items.find((cartItem) => cartItem.cartLineId === cartLineId);
  if (existing) {
    return updateCartItemQuantity(items, cartLineId, existing.quantity + 1);
  }
  return [
    ...items,
    {
      cartLineId,
      menuItemId: item.id,
      name: item.name,
      quantity: 1,
      unitPriceCents: item.priceCents,
      currency: item.currency,
      note: "",
      selectedModifiers,
      isSoldOutSnapshot: item.isSoldOut,
      taxRate: item.taxRate
    }
  ];
}

export function removeCartItem(items: CartItem[], cartLineId: string) {
  return items.filter((item) => item.cartLineId !== cartLineId && item.menuItemId !== cartLineId);
}

export function updateCartItemQuantity(items: CartItem[], cartLineId: string, quantity: number) {
  const boundedQuantity = Math.max(1, Math.min(99, Math.trunc(quantity)));
  return items.map((item) =>
    item.cartLineId === cartLineId || item.menuItemId === cartLineId ? { ...item, quantity: boundedQuantity } : item
  );
}

export function updateCartItemNote(items: CartItem[], cartLineId: string, note: string) {
  return items.map((item) =>
    item.cartLineId === cartLineId || item.menuItemId === cartLineId ? { ...item, note: note.slice(0, 500) } : item
  );
}

export function useCartStore(input: {
  restaurantSlug: string;
  tableCode: string;
  sessionToken: string;
  locale: string;
}) {
  const storageKey = useMemo(
    () => buildCartStorageKey(input.restaurantSlug, input.tableCode, input.sessionToken),
    [input.restaurantSlug, input.sessionToken, input.tableCode]
  );
  const [items, setItems] = useState<CartItem[]>([]);

  useEffect(() => {
    if (typeof window === "undefined" || !input.sessionToken) return;
    const stored = window.localStorage.getItem(storageKey);
    if (stored) {
      const parsed = JSON.parse(stored) as Array<CartItem & { cartLineId?: string }>;
      setItems(
        parsed.map((item) => ({
          ...item,
          cartLineId: item.cartLineId ?? buildCartLineId(item.menuItemId, item.selectedModifiers)
        }))
      );
    }
  }, [input.sessionToken, storageKey]);

  useEffect(() => {
    if (typeof window === "undefined" || !input.sessionToken) return;
    window.localStorage.setItem(storageKey, JSON.stringify(items));
  }, [input.sessionToken, items, storageKey]);

  const addItem = useCallback((item: CartMenuItemInput, selectedModifiers: CartModifier[] = []) => {
    setItems((current) => addCartItem(current, item, selectedModifiers));
  }, []);
  const removeItem = useCallback((cartLineId: string) => setItems((current) => removeCartItem(current, cartLineId)), []);
  const updateQuantity = useCallback(
    (cartLineId: string, quantity: number) => setItems((current) => updateCartItemQuantity(current, cartLineId, quantity)),
    []
  );
  const updateNote = useCallback(
    (cartLineId: string, note: string) => setItems((current) => updateCartItemNote(current, cartLineId, note)),
    []
  );
  const clearCart = useCallback(() => {
    setItems([]);
    if (typeof window !== "undefined") window.localStorage.removeItem(storageKey);
  }, [storageKey]);
  const totals = useMemo(() => calculateCartTotals(items), [items]);
  const state: CartState = {
    restaurantSlug: input.restaurantSlug,
    tableCode: input.tableCode,
    sessionToken: input.sessionToken,
    locale: input.locale,
    items,
    ...totals
  };
  return { state, addItem, removeItem, updateQuantity, updateNote, clearCart, getTotals: () => totals };
}
