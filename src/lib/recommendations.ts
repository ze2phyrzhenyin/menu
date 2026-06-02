import { normalizeLocale } from "@/lib/i18n";
import type { CartModifier } from "@/types/cart";
import type { PublicMenuDTO, PublicMenuItemDTO } from "@/types/public-menu";
import type {
  NormalizedRecommendationCriteriaDTO,
  RecommendationLanguage,
  RecommendationPlanDTO,
  RecommendationPlanItemDTO,
  RecommendationPreference,
  RecommendationRequestDTO,
  RecommendationResponseDTO
} from "@/types/recommendation";

const SUPPORTED_AVOID_CODES = new Set([
  "pork",
  "beef",
  "chicken",
  "seafood",
  "alcohol",
  "spicy",
  "very_spicy",
  "cilantro",
  "garlic",
  "onion"
]);
const SUPPORTED_PREFERENCES = new Set<RecommendationPreference>([
  "signature",
  "recommended",
  "not_too_spicy",
  "light",
  "sharing",
  "vegetarian",
  "vegetable"
]);
const EU_ALLERGEN_CODES = new Set([
  "gluten",
  "crustaceans",
  "eggs",
  "fish",
  "peanuts",
  "soybeans",
  "milk",
  "nuts",
  "celery",
  "mustard",
  "sesame",
  "sulfites",
  "lupin",
  "molluscs"
]);

const AVOID_TEXT_MATCHERS: Array<{ code: string; terms: string[] }> = [
  { code: "pork", terms: ["pork", "porc", "猪肉"] },
  { code: "beef", terms: ["beef", "boeuf", "牛肉"] },
  { code: "chicken", terms: ["chicken", "poulet", "鸡肉"] },
  { code: "seafood", terms: ["seafood", "fruits de mer", "海鲜"] },
  { code: "alcohol", terms: ["alcohol", "alcool", "酒精", "酒"] },
  { code: "cilantro", terms: ["cilantro", "coriander", "coriandre", "香菜"] },
  { code: "garlic", terms: ["garlic", "ail", "大蒜", "蒜"] },
  { code: "onion", terms: ["onion", "oignon", "洋葱"] },
  { code: "very_spicy", terms: ["very spicy", "too spicy", "tres epice", "太辣"] },
  { code: "spicy", terms: ["no spicy", "avoid spicy", "not spicy", "sans epice", "pas epice", "不吃辣", "不要辣"] }
];

const ALLERGEN_TEXT_MATCHERS: Array<{ code: string; terms: string[] }> = [
  { code: "gluten", terms: ["gluten", "麸质"] },
  { code: "crustaceans", terms: ["crustacean", "crustaces", "shellfish", "甲壳", "贝类"] },
  { code: "eggs", terms: ["egg", "oeuf", "鸡蛋"] },
  { code: "fish", terms: ["fish", "poisson", "鱼"] },
  { code: "peanuts", terms: ["peanut", "arachide", "花生"] },
  { code: "soybeans", terms: ["soy", "soja", "大豆"] },
  { code: "milk", terms: ["milk", "lait", "乳"] },
  { code: "nuts", terms: ["nuts", "fruit a coque", "坚果"] },
  { code: "celery", terms: ["celery", "celeri", "芹菜"] },
  { code: "mustard", terms: ["mustard", "moutarde", "芥末"] },
  { code: "sesame", terms: ["sesame", "芝麻"] },
  { code: "sulfites", terms: ["sulfite", "亚硫酸"] },
  { code: "lupin", terms: ["lupin", "羽扇豆"] },
  { code: "molluscs", terms: ["mollusc", "mollusque", "shellfish", "软体", "贝类"] }
];

const PREFERENCE_TEXT_MATCHERS: Array<{ code: RecommendationPreference; terms: string[] }> = [
  { code: "signature", terms: ["signature", "specialite", "specialty", "招牌", "特色"] },
  { code: "recommended", terms: ["recommend", "recommande", "推荐"] },
  { code: "not_too_spicy", terms: ["not too spicy", "pas trop epice", "不要太辣", "不太辣"] },
  { code: "light", terms: ["light", "leger", "清淡"] },
  { code: "sharing", terms: ["sharing", "share", "partager", "分着吃", "分享"] },
  { code: "vegetarian", terms: ["vegetarian", "vegetarien", "素食"] },
  { code: "vegetable", terms: ["vegetable", "legume", "蔬菜"] }
];

function normalizeLanguage(locale: string): RecommendationLanguage {
  const normalized = normalizeLocale(locale);
  return normalized === "en" || normalized === "zh" ? normalized : "fr";
}

function uniqueSorted(values: string[]) {
  return Array.from(new Set(values.filter(Boolean))).sort();
}

function parsePeopleCount(text: string): number | null {
  const numeric = text.match(/(\d{1,2})\s*(?:people|persons|personnes|personne|guests|guest|人|位|个)/i);
  if (numeric) return Math.max(1, Math.min(20, Number(numeric[1])));
  if (/(?:两|二)\s*(?:个)?(?:人|位)/.test(text)) return 2;
  if (/一\s*(?:个)?(?:人|位)/.test(text)) return 1;
  if (/三\s*(?:个)?(?:人|位)/.test(text)) return 3;
  if (/四\s*(?:个)?(?:人|位)/.test(text)) return 4;
  return null;
}

function parseBudgetCents(text: string): number | null {
  const explicit = text.match(/(\d{1,4}(?:[,.]\d{1,2})?)\s*(?:€|eur|euro|euros|欧)/i);
  const keyword = text.match(/(?:budget|预算|budget de)\s*(?:de\s*)?(\d{1,4}(?:[,.]\d{1,2})?)/i);
  const match = explicit ?? keyword;
  if (!match) return null;
  const euros = Number(match[1].replace(",", "."));
  if (!Number.isFinite(euros)) return null;
  return Math.max(100, Math.min(1000000, Math.round(euros * 100)));
}

function normalizeTextForMatching(value: string) {
  return value
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function containsTerm(text: string, term: string) {
  return text.includes(normalizeTextForMatching(term));
}

function parseMatchedCodes<T extends string>(text: string, matchers: Array<{ code: T; terms: string[] }>): T[] {
  const normalized = normalizeTextForMatching(text);
  return uniqueSorted(
    matchers.filter((matcher) => matcher.terms.some((term) => containsTerm(normalized, term))).map((matcher) => matcher.code)
  ) as T[];
}

function textContainsSupportedRestriction(text: string) {
  const normalized = normalizeTextForMatching(text);
  return [...AVOID_TEXT_MATCHERS, ...ALLERGEN_TEXT_MATCHERS].some((matcher) =>
    matcher.terms.some((term) => containsTerm(normalized, term))
  );
}

function parseUnsupportedAvoidTerms(text: string) {
  const terms: string[] = [];
  const patterns = [
    /不吃([^，。,.；;]+)/g,
    /不要([^，。,.；;]+)/g,
    /\bno\s+([a-z][a-z\s-]{1,40})/gi,
    /\bwithout\s+([a-z][a-z\s-]{1,40})/gi,
    /\bsans\s+([a-z][a-z\s-]{1,40})/gi
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      const term = match[1]?.trim().replace(/\s+/g, " ");
      if (term && !textContainsSupportedRestriction(term)) terms.push(term.slice(0, 40));
    }
  }
  return uniqueSorted(terms);
}

function normalizeAvoidCodes(values: string[] | undefined, text: string) {
  const explicit = (values ?? []).map((value) => value.trim().toLocaleLowerCase()).filter((value) => SUPPORTED_AVOID_CODES.has(value));
  return uniqueSorted([...explicit, ...parseMatchedCodes(text, AVOID_TEXT_MATCHERS)]);
}

function normalizeAllergenCodes(values: string[] | undefined, text: string) {
  const explicit = (values ?? []).map((value) => value.trim().toLocaleLowerCase()).filter((value) => EU_ALLERGEN_CODES.has(value));
  return uniqueSorted([...explicit, ...parseMatchedCodes(text, ALLERGEN_TEXT_MATCHERS)]);
}

function normalizePreferences(values: string[] | undefined, text: string, wantsSignature?: boolean) {
  const explicit = (values ?? [])
    .map((value) => value.trim().toLocaleLowerCase())
    .filter((value): value is RecommendationPreference => SUPPORTED_PREFERENCES.has(value as RecommendationPreference));
  const parsed = parseMatchedCodes(text, PREFERENCE_TEXT_MATCHERS);
  return uniqueSorted([...(wantsSignature ? ["signature"] : []), ...explicit, ...parsed]) as RecommendationPreference[];
}

export function normalizeRecommendationInput(input: RecommendationRequestDTO): NormalizedRecommendationCriteriaDTO {
  const text = input.text?.trim() ?? "";
  const avoid = normalizeAvoidCodes(input.avoid, text);
  const preferences = normalizePreferences(input.preferences, text, input.wantsSignature);
  const maxSpiceLevel =
    typeof input.maxSpiceLevel === "number"
      ? Math.max(0, Math.min(5, Math.trunc(input.maxSpiceLevel)))
      : avoid.includes("spicy")
        ? 0
        : avoid.includes("very_spicy") || preferences.includes("not_too_spicy")
          ? 1
          : null;
  return {
    peopleCount: Math.max(1, Math.min(20, Math.trunc(input.peopleCount ?? parsePeopleCount(text) ?? 2))),
    budgetCents: input.budgetCents ? Math.max(100, Math.trunc(input.budgetCents)) : parseBudgetCents(text),
    avoid,
    avoidAllergens: normalizeAllergenCodes(input.avoidAllergens, text),
    preferences,
    wantsSignature: Boolean(input.wantsSignature || preferences.includes("signature")),
    maxSpiceLevel,
    language: normalizeLanguage(input.locale),
    unsupportedAvoidTerms: parseUnsupportedAvoidTerms(text)
  };
}

function tagCodes(item: PublicMenuItemDTO) {
  return item.dietaryTags.map((tag) => tag.code);
}

function hasAnyTag(item: PublicMenuItemDTO, codes: string[]) {
  const tags = new Set(tagCodes(item));
  return codes.some((code) => tags.has(code));
}

function isVegetableLike(item: PublicMenuItemDTO) {
  return hasAnyTag(item, ["vegetarian", "vegan"]);
}

function selectedDefaultModifiers(item: PublicMenuItemDTO): CartModifier[] {
  return item.modifiers.flatMap((modifier) => {
    if (!modifier.isRequired || modifier.minChoices <= 0) return [];
    const option = modifier.options[0];
    return option
      ? [{ modifierOptionId: option.id, name: `${modifier.name}: ${option.name}`, priceDeltaCents: option.priceDeltaCents }]
      : [];
  });
}

function requiredChoicesAreRepresentable(item: PublicMenuItemDTO) {
  return item.modifiers.every((modifier) => !modifier.isRequired || modifier.minChoices <= 0 || modifier.options.length > 0);
}

function unitPriceWithDefaultModifiers(item: PublicMenuItemDTO) {
  return item.priceCents + selectedDefaultModifiers(item).reduce((sum, modifier) => sum + modifier.priceDeltaCents, 0);
}

function itemIsEligible(item: PublicMenuItemDTO, criteria: NormalizedRecommendationCriteriaDTO) {
  if (item.isSoldOut) return false;
  if (item.isAlcohol) return false;
  if (!requiredChoicesAreRepresentable(item)) return false;
  const avoidTags = criteria.avoid.filter((code) => code !== "very_spicy");
  if (hasAnyTag(item, avoidTags)) return false;
  if (criteria.maxSpiceLevel !== null && item.spiceLevel > criteria.maxSpiceLevel) return false;
  if (item.allergens.some((allergen) => criteria.avoidAllergens.includes(allergen.code))) return false;
  return true;
}

interface Candidate {
  item: PublicMenuItemDTO;
  unitPriceCents: number;
}

function flattenEligibleCandidates(menu: PublicMenuDTO, criteria: NormalizedRecommendationCriteriaDTO): Candidate[] {
  return menu.categories
    .flatMap((category) => category.items)
    .filter((item) => itemIsEligible(item, criteria))
    .map((item) => ({ item, unitPriceCents: unitPriceWithDefaultModifiers(item) }))
    .filter((candidate) => candidate.unitPriceCents > 0);
}

function scoreCandidate(candidate: Candidate, criteria: NormalizedRecommendationCriteriaDTO, strategy: "signature" | "light" | "value") {
  const item = candidate.item;
  const tags = tagCodes(item);
  let score = 0;
  if (item.isSignature || tags.includes("signature")) score += strategy === "signature" ? 80 : 30;
  if (item.isRecommended) score += strategy === "signature" ? 45 : 25;
  if (item.suitableForSharing) score += criteria.peopleCount > 1 ? 24 : 6;
  if (item.recommendedServings) score += Math.max(0, 18 - Math.abs(criteria.peopleCount - item.recommendedServings) * 6);
  if (strategy === "light") {
    score += Math.max(0, 20 - item.spiceLevel * 8);
    if (tags.includes("vegetarian") || tags.includes("vegan")) score += 28;
    if (item.suitableForKids) score += 8;
  }
  if (strategy === "value") {
    score += Math.max(0, 50 - Math.floor(candidate.unitPriceCents / 200));
  }
  if (criteria.preferences.includes("vegetarian") && (tags.includes("vegetarian") || tags.includes("vegan"))) score += 30;
  if (criteria.preferences.includes("vegetable") && (tags.includes("vegetarian") || tags.includes("vegan"))) score += 20;
  if (criteria.preferences.includes("sharing") && item.suitableForSharing) score += 20;
  return score;
}

function candidateToPlanItem(candidate: Candidate): RecommendationPlanItemDTO {
  return {
    menuItemId: candidate.item.id,
    name: candidate.item.name,
    quantity: 1,
    unitPriceCents: candidate.unitPriceCents,
    lineTotalCents: candidate.unitPriceCents,
    currency: candidate.item.currency,
    selectedModifiers: selectedDefaultModifiers(candidate.item),
    allergens: candidate.item.allergens,
    dietaryTags: candidate.item.dietaryTags,
    spiceLevel: candidate.item.spiceLevel
  };
}

function planTitle(kind: "signature" | "light" | "value", language: RecommendationLanguage) {
  const titles = {
    fr: {
      signature: "Formule signature",
      light: "Formule douce",
      value: "Formule budget maitrise"
    },
    en: {
      signature: "Signature set",
      light: "Milder set",
      value: "Value set"
    },
    zh: {
      signature: "招牌组合",
      light: "清淡组合",
      value: "预算友好组合"
    }
  };
  return titles[language][kind];
}

function reasonText(kind: "signature" | "light" | "value", criteria: NormalizedRecommendationCriteriaDTO, totalCents: number) {
  const withinBudget = criteria.budgetCents !== null && totalCents <= criteria.budgetCents;
  const budgetText = withinBudget
    ? { fr: "dans votre budget", en: "within your budget", zh: "控制在预算内" }[criteria.language]
    : { fr: "avec un total calcule depuis le menu", en: "with a total calculated from the menu", zh: "总价按菜单实时计算" }[
        criteria.language
      ];
  const signatureText =
    kind === "signature"
      ? { fr: "avec une selection signature", en: "with a signature pick", zh: "包含招牌选择" }[criteria.language]
      : { fr: "avec des plats compatibles avec vos criteres", en: "with dishes matching your criteria", zh: "匹配你的筛选条件" }[
          criteria.language
        ];
  const spiceText =
    criteria.maxSpiceLevel !== null
      ? { fr: "et un niveau epice limite", en: "and limited spice level", zh: "并控制辣度" }[criteria.language]
      : "";
  const peopleText = {
    fr: `pour ${criteria.peopleCount} personne${criteria.peopleCount > 1 ? "s" : ""}`,
    en: `for ${criteria.peopleCount} ${criteria.peopleCount > 1 ? "people" : "person"}`,
    zh: `适合 ${criteria.peopleCount} 人`
  }[criteria.language];
  return [peopleText, budgetText, signatureText, spiceText].filter(Boolean).join(", ") + ".";
}

function allergenNotice(items: RecommendationPlanItemDTO[], language: RecommendationLanguage) {
  const allergenNames = uniqueSorted(items.flatMap((item) => item.allergens.map((allergen) => allergen.name)));
  if (allergenNames.length === 0) {
    return {
      fr: "Aucun allergene majeur liste sur ces plats.",
      en: "No listed major allergens on these dishes.",
      zh: "这些菜品未列出主要过敏原。"
    }[language];
  }
  return {
    fr: `Allergenes listes: ${allergenNames.join(", ")}.`,
    en: `Listed allergens: ${allergenNames.join(", ")}.`,
    zh: `过敏原提示：${allergenNames.join("、")}。`
  }[language];
}

function buildPlan(
  kind: "signature" | "light" | "value",
  candidates: Candidate[],
  criteria: NormalizedRecommendationCriteriaDTO
): RecommendationPlanDTO | null {
  const sorted = [...candidates].sort((left, right) => {
    const scoreDelta = scoreCandidate(right, criteria, kind) - scoreCandidate(left, criteria, kind);
    return scoreDelta || left.unitPriceCents - right.unitPriceCents;
  });
  const baseTargetItems = Math.min(4, Math.max(2, criteria.peopleCount + (criteria.peopleCount > 1 ? 1 : 0)));
  const targetItems = kind === "value" ? Math.max(2, Math.min(baseTargetItems, criteria.peopleCount)) : baseTargetItems;
  const minItems = Math.min(2, sorted.length);
  const selected: RecommendationPlanItemDTO[] = [];
  let totalCents = 0;
  if (criteria.preferences.includes("vegetable")) {
    const vegetableCandidate = sorted.find(
      (candidate) => isVegetableLike(candidate.item) && (criteria.budgetCents === null || candidate.unitPriceCents <= criteria.budgetCents)
    );
    if (vegetableCandidate) {
      selected.push(candidateToPlanItem(vegetableCandidate));
      totalCents += vegetableCandidate.unitPriceCents;
    }
  }
  for (const candidate of sorted) {
    if (selected.some((item) => item.menuItemId === candidate.item.id)) continue;
    if (criteria.budgetCents !== null && totalCents + candidate.unitPriceCents > criteria.budgetCents) continue;
    selected.push(candidateToPlanItem(candidate));
    totalCents += candidate.unitPriceCents;
    if (selected.length >= targetItems) break;
  }
  if (selected.length === 0) return null;
  if (selected.length < minItems) return null;
  const currency = selected[0]?.currency ?? "EUR";
  return {
    id: kind,
    title: planTitle(kind, criteria.language),
    totalCents,
    currency,
    reason: reasonText(kind, criteria, totalCents),
    allergenNotice: allergenNotice(selected, criteria.language),
    items: selected,
    quickActions: ["cheaper", "less_spicy", "remove_ingredient", "add_vegetable"]
  };
}

export function buildStructuredRecommendation(
  menu: PublicMenuDTO,
  input: RecommendationRequestDTO
): RecommendationResponseDTO {
  const criteria = normalizeRecommendationInput(input);
  const candidates = flattenEligibleCandidates(menu, criteria);
  const plans = [buildPlan("signature", candidates, criteria), buildPlan("light", candidates, criteria), buildPlan("value", candidates, criteria)]
    .filter((plan): plan is RecommendationPlanDTO => Boolean(plan))
    .filter((plan, index, allPlans) => {
      const key = plan.items.map((item) => item.menuItemId).sort().join(",");
      return allPlans.findIndex((candidate) => candidate.items.map((item) => item.menuItemId).sort().join(",") === key) === index;
    })
    .slice(0, 3);
  const warnings = [
    ...(criteria.unsupportedAvoidTerms.length > 0
      ? [
          {
            fr: "Certains ingredients saisis ne sont pas encore filtres automatiquement.",
            en: "Some typed ingredient exclusions are not automatically guaranteed yet.",
            zh: "部分手动输入的食材忌口暂时不能自动保证。"
          }[criteria.language]
        ]
      : []),
    ...(plans.length === 0
      ? [
          {
            fr: "Aucune combinaison compatible n'a ete trouvee avec ces criteres.",
            en: "No compatible set was found for these criteria.",
            zh: "没有找到符合这些条件的组合。"
          }[criteria.language]
        ]
      : [])
  ];
  return { criteria, plans, warnings };
}
