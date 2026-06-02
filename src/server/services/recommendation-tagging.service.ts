import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import {
  RECOMMENDATION_READINESS_CATALOG,
  type RecommendationReadinessCatalogTerm
} from "@/lib/recommendation-readiness-catalog";
import { DomainError } from "@/server/services/order.service";

type TaggingMenuItem = Prisma.MenuItemGetPayload<{
  include: {
    category: { include: { translations: true } };
    translations: true;
    tags: { include: { tag: true } };
    allergens: { include: { allergen: true } };
  };
}>;

export type RecommendationTaggingCandidateDTO = {
  menuItemId: string;
  sku: string | null;
  nameFr: string;
  categoryNameFr: string;
  descriptionFr: string | null;
  isActive: boolean;
  isSoldOut: boolean;
  priceCents: number;
  currency: string;
  matchedTerms: string[];
  existingCodes: string[];
  missingCodes: string[];
  alreadyComplete: boolean;
};

export type RecommendationTaggingTermDTO = {
  key: string;
  labelFr: string;
  labelEn: string;
  labelZh: string;
  field: "avoid" | "avoidAllergens";
  requiredCodes: string[];
  matchingExamples: string[];
  missingStructuredCodes: string[];
};

export type RecommendationTaggingDTO = {
  term: RecommendationTaggingTermDTO;
  candidates: RecommendationTaggingCandidateDTO[];
};

export type RecommendationTaggingApplyResultDTO = {
  termKey: string;
  menuItemIds: string[];
  appliedDietaryTagCodes: string[];
  appliedAllergenCodes: string[];
  createdMenuItemTagLinks: number;
  createdMenuItemAllergenLinks: number;
  reviewResetItemIds: string[];
  reviewResetFields: Array<"allergenStatus" | "dietaryTagStatus">;
};

function termByKey(termKey: string) {
  const term = RECOMMENDATION_READINESS_CATALOG.find((candidate) => candidate.key === termKey);
  if (!term) throw new DomainError("VALIDATION_ERROR", "Unsupported recommendation tagging term", { termKey });
  return term;
}

function requiredDietaryTagCodes(term: RecommendationReadinessCatalogTerm) {
  return (term.dietaryTags ?? []).map((tag) => tag.code);
}

function requiredAllergenCodes(term: RecommendationReadinessCatalogTerm) {
  return (term.allergens ?? []).map((allergen) => allergen.code);
}

function requiredCodes(term: RecommendationReadinessCatalogTerm) {
  return [...requiredDietaryTagCodes(term), ...requiredAllergenCodes(term)];
}

function normalizeText(value: string) {
  return value
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsCjk(value: string) {
  return /[\u3400-\u9fff]/.test(value);
}

function textMatchesTerm(text: string, term: string) {
  const normalizedText = normalizeText(text);
  const normalizedTerm = normalizeText(term.trim());
  if (!normalizedTerm) return false;
  if (containsCjk(normalizedTerm) || normalizedTerm.includes(" ")) return normalizedText.includes(normalizedTerm);
  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(normalizedTerm)}(?=$|[^a-z0-9])`, "i");
  return pattern.test(normalizedText);
}

function localizedName(translations: Array<{ locale: string; name: string }>) {
  return translations.find((translation) => translation.locale === "fr")?.name ?? translations[0]?.name ?? "Untitled";
}

function localizedDescription(translations: Array<{ locale: string; description: string | null }>) {
  return translations.find((translation) => translation.locale === "fr")?.description ?? translations[0]?.description ?? null;
}

function searchableText(item: TaggingMenuItem) {
  return item.translations
    .flatMap((translation) => [
      translation.name,
      translation.description,
      translation.highlights,
      translation.recommendationReason,
      translation.imageAlt
    ])
    .filter((value): value is string => Boolean(value))
    .join(" ");
}

function candidateFromItem(item: TaggingMenuItem, term: RecommendationReadinessCatalogTerm): RecommendationTaggingCandidateDTO {
  const text = searchableText(item);
  const matchedTerms = term.matchingExamples.filter((example) => textMatchesTerm(text, example));
  const existingCodes =
    term.field === "avoid"
      ? item.tags.map(({ tag }) => tag.code).filter((code) => requiredDietaryTagCodes(term).includes(code))
      : item.allergens.map(({ allergen }) => allergen.code).filter((code) => requiredAllergenCodes(term).includes(code));
  const missingCodes = requiredCodes(term).filter((code) => !existingCodes.includes(code));
  return {
    menuItemId: item.id,
    sku: item.sku,
    nameFr: localizedName(item.translations),
    categoryNameFr: localizedName(item.category.translations),
    descriptionFr: localizedDescription(item.translations),
    isActive: item.isActive,
    isSoldOut: item.isSoldOut,
    priceCents: item.basePriceCents,
    currency: item.currency,
    matchedTerms,
    existingCodes,
    missingCodes,
    alreadyComplete: missingCodes.length === 0
  };
}

async function loadStructuredRows(term: RecommendationReadinessCatalogTerm) {
  const [dietaryTags, allergens] = await Promise.all([
    db.dietaryTag.findMany({ where: { code: { in: requiredDietaryTagCodes(term) } }, orderBy: { code: "asc" } }),
    db.allergen.findMany({ where: { code: { in: requiredAllergenCodes(term) } }, orderBy: { code: "asc" } })
  ]);
  const existingCodes = new Set([...dietaryTags.map((tag) => tag.code), ...allergens.map((allergen) => allergen.code)]);
  const missingStructuredCodes = requiredCodes(term).filter((code) => !existingCodes.has(code));
  return { dietaryTags, allergens, missingStructuredCodes };
}

export async function getRecommendationTaggingCandidates(input: { restaurantId: string; termKey: string }): Promise<RecommendationTaggingDTO> {
  const term = termByKey(input.termKey);
  const structuredRows = await loadStructuredRows(term);
  const items = await db.menuItem.findMany({
    where: { restaurantId: input.restaurantId },
    include: {
      category: { include: { translations: true } },
      translations: true,
      tags: { include: { tag: true } },
      allergens: { include: { allergen: true } }
    },
    orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }]
  });
  const candidates = items
    .map((item) => candidateFromItem(item, term))
    .filter((candidate) => candidate.matchedTerms.length > 0 || candidate.existingCodes.length > 0);

  return {
    term: {
      key: term.key,
      labelFr: term.labelFr,
      labelEn: term.labelEn,
      labelZh: term.labelZh,
      field: term.field,
      requiredCodes: requiredCodes(term),
      matchingExamples: term.matchingExamples,
      missingStructuredCodes: structuredRows.missingStructuredCodes
    },
    candidates
  };
}

export async function applyRecommendationTagging(input: {
  restaurantId: string;
  termKey: string;
  menuItemIds: string[];
}): Promise<RecommendationTaggingApplyResultDTO> {
  const term = termByKey(input.termKey);
  const menuItemIds = Array.from(new Set(input.menuItemIds));
  const structuredRows = await loadStructuredRows(term);
  if (structuredRows.missingStructuredCodes.length > 0) {
    throw new DomainError("MENU_NOT_READY", "Recommendation structured terms are missing", {
      termKey: term.key,
      missingCodes: structuredRows.missingStructuredCodes
    });
  }
  const items = await db.menuItem.findMany({
    where: { restaurantId: input.restaurantId, id: { in: menuItemIds } },
    include: {
      tags: { include: { tag: true } },
      allergens: { include: { allergen: true } }
    }
  });
  if (items.length !== menuItemIds.length) {
    throw new DomainError("NOT_FOUND", "One or more selected menu items were not found for this restaurant");
  }
  const appliedDietaryTagCodes = structuredRows.dietaryTags.map((tag) => tag.code);
  const appliedAllergenCodes = structuredRows.allergens.map((allergen) => allergen.code);
  const itemsNeedingDietaryReview = items
    .filter((item) => appliedDietaryTagCodes.some((code) => !item.tags.some(({ tag }) => tag.code === code)))
    .map((item) => item.id);
  const itemsNeedingAllergenReview = items
    .filter((item) => appliedAllergenCodes.some((code) => !item.allergens.some(({ allergen }) => allergen.code === code)))
    .map((item) => item.id);
  const reviewResetItemIds = Array.from(new Set([...itemsNeedingDietaryReview, ...itemsNeedingAllergenReview]));
  const reviewResetFields: RecommendationTaggingApplyResultDTO["reviewResetFields"] = [
    ...(itemsNeedingDietaryReview.length > 0 ? (["dietaryTagStatus"] as const) : []),
    ...(itemsNeedingAllergenReview.length > 0 ? (["allergenStatus"] as const) : [])
  ];
  const result = await db.$transaction(async (tx) => {
    const menuItemTagLinks =
      structuredRows.dietaryTags.length > 0
        ? await tx.menuItemTag.createMany({
            data: menuItemIds.flatMap((menuItemId) => structuredRows.dietaryTags.map((tag) => ({ menuItemId, tagId: tag.id }))),
            skipDuplicates: true
          })
        : { count: 0 };
    const menuItemAllergenLinks =
      structuredRows.allergens.length > 0
        ? await tx.menuItemAllergen.createMany({
            data: menuItemIds.flatMap((menuItemId) => structuredRows.allergens.map((allergen) => ({ menuItemId, allergenId: allergen.id }))),
            skipDuplicates: true
          })
        : { count: 0 };
    for (const menuItemId of reviewResetItemIds) {
      const resetDietaryTags = itemsNeedingDietaryReview.includes(menuItemId);
      const resetAllergens = itemsNeedingAllergenReview.includes(menuItemId);
      await tx.menuItemComplianceReview.upsert({
        where: { menuItemId },
        create: {
          restaurantId: input.restaurantId,
          menuItemId,
          allergenStatus: "NEEDS_REVIEW",
          dietaryTagStatus: "NEEDS_REVIEW",
          tvaStatus: "NEEDS_REVIEW",
          notes: "Recommendation bulk tagging changed structured restriction data; restaurant confirmation is required."
        },
        update: {
          ...(resetAllergens ? { allergenStatus: "NEEDS_REVIEW" as const } : {}),
          ...(resetDietaryTags ? { dietaryTagStatus: "NEEDS_REVIEW" as const } : {}),
          reviewedByUserId: null,
          reviewedAt: null
        }
      });
    }
    return { menuItemTagLinks, menuItemAllergenLinks };
  });
  return {
    termKey: term.key,
    menuItemIds,
    appliedDietaryTagCodes,
    appliedAllergenCodes,
    createdMenuItemTagLinks: result.menuItemTagLinks.count,
    createdMenuItemAllergenLinks: result.menuItemAllergenLinks.count,
    reviewResetItemIds,
    reviewResetFields
  };
}
