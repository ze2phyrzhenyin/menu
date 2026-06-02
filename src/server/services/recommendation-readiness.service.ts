import { db } from "@/lib/db";
import {
  RECOMMENDATION_READINESS_CATALOG,
  type RecommendationReadinessCatalogTerm,
  type RecommendationReadinessRecordType
} from "@/lib/recommendation-readiness-catalog";

type ExistingDietaryTag = {
  id: string;
  code: string;
  nameFr: string;
  nameEn: string;
  nameZh: string;
  kind: string;
};

type ExistingAllergen = {
  id: string;
  code: string;
  nameFr: string;
  nameEn: string;
  nameZh: string;
  isEuMajor: boolean;
};

export type RecommendationReadinessTermDTO = {
  key: string;
  type: RecommendationReadinessRecordType;
  field: "avoid" | "avoidAllergens";
  labelFr: string;
  labelEn: string;
  labelZh: string;
  descriptionFr: string;
  descriptionEn: string;
  descriptionZh: string;
  matchingExamples: string[];
  requiredCodes: string[];
  existingCodes: string[];
  missingCodes: string[];
  ready: boolean;
};

export type RecommendationReadinessDTO = {
  ready: boolean;
  totalTerms: number;
  readyTerms: number;
  missingTerms: number;
  terms: RecommendationReadinessTermDTO[];
  dietaryTags: ExistingDietaryTag[];
  allergens: ExistingAllergen[];
};

function requiredCodes(term: RecommendationReadinessCatalogTerm) {
  return [...(term.dietaryTags ?? []).map((tag) => tag.code), ...(term.allergens ?? []).map((allergen) => allergen.code)];
}

function buildTermDTO(
  term: RecommendationReadinessCatalogTerm,
  dietaryTagCodes: Set<string>,
  allergenCodes: Set<string>
): RecommendationReadinessTermDTO {
  const codes = requiredCodes(term);
  const existingCodes = codes.filter((code) => (term.field === "avoid" ? dietaryTagCodes.has(code) : allergenCodes.has(code)));
  const missingCodes = codes.filter((code) => !existingCodes.includes(code));
  return {
    key: term.key,
    type: term.type,
    field: term.field,
    labelFr: term.labelFr,
    labelEn: term.labelEn,
    labelZh: term.labelZh,
    descriptionFr: term.descriptionFr,
    descriptionEn: term.descriptionEn,
    descriptionZh: term.descriptionZh,
    matchingExamples: term.matchingExamples,
    requiredCodes: codes,
    existingCodes,
    missingCodes,
    ready: missingCodes.length === 0
  };
}

export async function getRecommendationReadiness(): Promise<RecommendationReadinessDTO> {
  const [dietaryTags, allergens] = await Promise.all([
    db.dietaryTag.findMany({ orderBy: { code: "asc" } }),
    db.allergen.findMany({ orderBy: { code: "asc" } })
  ]);
  const dietaryTagCodes = new Set(dietaryTags.map((tag) => tag.code));
  const allergenCodes = new Set(allergens.map((allergen) => allergen.code));
  const terms = RECOMMENDATION_READINESS_CATALOG.map((term) => buildTermDTO(term, dietaryTagCodes, allergenCodes));
  const readyTerms = terms.filter((term) => term.ready).length;
  return {
    ready: readyTerms === terms.length,
    totalTerms: terms.length,
    readyTerms,
    missingTerms: terms.length - readyTerms,
    terms,
    dietaryTags,
    allergens
  };
}

export async function completeRecommendationReadiness(input?: { termKeys?: string[] }) {
  const termKeyFilter = input?.termKeys?.length ? new Set(input.termKeys) : null;
  const selectedTerms = termKeyFilter
    ? RECOMMENDATION_READINESS_CATALOG.filter((term) => termKeyFilter.has(term.key))
    : RECOMMENDATION_READINESS_CATALOG;
  const [existingDietaryTags, existingAllergens] = await Promise.all([
    db.dietaryTag.findMany({ select: { code: true } }),
    db.allergen.findMany({ select: { code: true } })
  ]);
  const existingDietaryTagCodes = new Set(existingDietaryTags.map((tag) => tag.code));
  const existingAllergenCodes = new Set(existingAllergens.map((allergen) => allergen.code));
  const dietaryTagsToCreate = new Map<string, NonNullable<RecommendationReadinessCatalogTerm["dietaryTags"]>[number]>();
  const allergensToCreate = new Map<string, NonNullable<RecommendationReadinessCatalogTerm["allergens"]>[number]>();

  for (const term of selectedTerms) {
    for (const tag of term.dietaryTags ?? []) {
      if (!existingDietaryTagCodes.has(tag.code)) dietaryTagsToCreate.set(tag.code, tag);
    }
    for (const allergen of term.allergens ?? []) {
      if (!existingAllergenCodes.has(allergen.code)) allergensToCreate.set(allergen.code, allergen);
    }
  }

  const created = await db.$transaction(async (tx) => {
    const dietaryTags = [];
    const allergens = [];
    for (const tag of dietaryTagsToCreate.values()) {
      dietaryTags.push(await tx.dietaryTag.create({ data: tag }));
    }
    for (const allergen of allergensToCreate.values()) {
      allergens.push(await tx.allergen.create({ data: allergen }));
    }
    return { dietaryTags, allergens };
  });
  const readiness = await getRecommendationReadiness();
  return { created, readiness };
}
