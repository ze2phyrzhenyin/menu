type AuditLogLike = {
  action: string;
  createdAt: string;
  metadata?: unknown;
};

type MenuItemLike = {
  id: string;
  translations: Array<{ locale: string; name: string }>;
};

export type RecommendationTaggingAuditSummary = {
  termKey: string;
  createdAt: string;
  appliedDietaryTagCodes: string[];
  appliedAllergenCodes: string[];
  affectedMenuItemIds: string[];
  affectedItemNames: string[];
  createdMenuItemTagLinks: number;
  createdMenuItemAllergenLinks: number;
  reviewResetFields: string[];
};

function stringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string" && entry.length > 0) : [];
}

function numberValue(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function localizedName(translations: Array<{ locale: string; name: string }>) {
  return translations.find((translation) => translation.locale === "fr")?.name ?? translations[0]?.name ?? "Untitled";
}

export function latestRecommendationTaggingAuditSummary(
  logs: AuditLogLike[],
  menuItems: MenuItemLike[]
): RecommendationTaggingAuditSummary | null {
  const log = logs.find((entry) => entry.action === "recommendation_tagging.apply");
  if (!log || !log.metadata || typeof log.metadata !== "object") return null;

  const metadata = log.metadata as Record<string, unknown>;
  const termKey = typeof metadata.termKey === "string" ? metadata.termKey : "unknown";
  const appliedDietaryTagCodes = stringArray(metadata.appliedDietaryTagCodes);
  const appliedAllergenCodes = stringArray(metadata.appliedAllergenCodes);
  const affectedMenuItemIds = stringArray(metadata.reviewResetItemIds);
  const fallbackMenuItemIds = stringArray(metadata.menuItemIds);
  const visibleMenuItemIds = affectedMenuItemIds.length > 0 ? affectedMenuItemIds : fallbackMenuItemIds;
  const itemNameById = new Map(menuItems.map((item) => [item.id, localizedName(item.translations)]));

  return {
    termKey,
    createdAt: log.createdAt,
    appliedDietaryTagCodes,
    appliedAllergenCodes,
    affectedMenuItemIds: visibleMenuItemIds,
    affectedItemNames: visibleMenuItemIds.map((itemId) => itemNameById.get(itemId) ?? itemId),
    createdMenuItemTagLinks: numberValue(metadata.createdMenuItemTagLinks),
    createdMenuItemAllergenLinks: numberValue(metadata.createdMenuItemAllergenLinks),
    reviewResetFields: stringArray(metadata.reviewResetFields)
  };
}
