export function parseFocusedReviewItemIds(input: {
  focusItemId?: string | null;
  focusItemIds?: string | null;
  maxItems?: number;
}) {
  const ids = [
    ...(input.focusItemId?.trim() ? [input.focusItemId.trim()] : []),
    ...(input.focusItemIds
      ? input.focusItemIds
          .split(",")
          .map((itemId) => itemId.trim())
          .filter(Boolean)
      : [])
  ];
  return Array.from(new Set(ids)).slice(0, input.maxItems ?? 100);
}

export function buildFocusedReviewHref(input: { restaurantSlug: string; menuItemIds: string[]; returnTo?: string }) {
  if (input.menuItemIds.length === 0) return null;
  const searchParams = new URLSearchParams({
    restaurantSlug: input.restaurantSlug,
    focusItemIds: input.menuItemIds.join(",")
  });
  if (input.returnTo) searchParams.set("returnTo", input.returnTo);
  return `/fr/admin/menu-review?${searchParams.toString()}`;
}
