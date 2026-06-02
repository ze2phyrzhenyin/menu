import type { PrismaClient } from "@prisma/client";
import { parseMoneyToCents } from "../lib/validation";

export const MENU_IMPORT_LOCALES = ["fr", "en", "zh"] as const;
export type MenuImportLocale = (typeof MENU_IMPORT_LOCALES)[number];

export const DEFAULT_MENU_IMPORT_REFERENCE = {
  taxRateNames: ["TVA 5.5%", "TVA 10%", "TVA 20%"],
  allergenCodes: [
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
  ],
  dietaryTagCodes: [
    "pork",
    "beef",
    "chicken",
    "seafood",
    "vegetarian",
    "vegan",
    "gluten-free-friendly",
    "halal-friendly",
    "spicy",
    "signature",
    "alcohol"
  ]
} as const;

export type MenuImportReference = {
  taxRateNames: readonly string[];
  allergenCodes: readonly string[];
  dietaryTagCodes: readonly string[];
};

export type LocalizedCategoryText = {
  name: string;
  description?: string;
};

export type LocalizedMenuItemText = {
  name: string;
  description: string;
  highlights?: string;
  recommendationReason?: string;
  imageAlt?: string;
};

export type MenuImportCategory = {
  key: string;
  sortOrder?: number;
  isActive?: boolean;
  translations: Record<MenuImportLocale, LocalizedCategoryText>;
};

export type MenuImportItem = {
  sku: string;
  categoryKey: string;
  price?: string | number;
  priceCents?: number;
  currency?: string;
  taxRateName: string;
  sortOrder?: number;
  flags?: {
    isActive?: boolean;
    isSoldOut?: boolean;
    isRecommended?: boolean;
    isSignature?: boolean;
    isNew?: boolean;
    isAlcohol?: boolean;
  };
  spiceLevel?: number;
  sweetness?: number | null;
  saltiness?: number | null;
  sourness?: number | null;
  richness?: number | null;
  lightness?: number | null;
  recommendedServings?: number | null;
  estimatedPrepMinutes?: number | null;
  suitableForKids?: boolean;
  suitableForSharing?: boolean;
  recommendationWeight?: number | null;
  allergens?: string[];
  dietaryTags?: string[];
  image?: {
    url?: string;
    alt?: Partial<Record<MenuImportLocale, string>>;
  };
  bundleChoices?: Array<{
    name: string;
    type?: string;
    isRequired?: boolean;
    minChoices?: number;
    maxChoices?: number;
    options: Array<{
      name: string;
      priceDeltaCents?: number;
      isActive?: boolean;
      sortOrder?: number;
    }>;
  }>;
  translations: Record<MenuImportLocale, LocalizedMenuItemText>;
};

export type MenuImportDocument = {
  restaurantSlug: string;
  currency?: string;
  categories: MenuImportCategory[];
  items: MenuImportItem[];
};

export type MenuImportError = {
  code: string;
  path: string;
  message: string;
};

export type MenuImportWarning = {
  code: string;
  path: string;
  message: string;
};

export type NormalizedMenuImportCategory = Required<Pick<MenuImportCategory, "key" | "sortOrder" | "isActive">> & {
  translations: Record<MenuImportLocale, LocalizedCategoryText>;
};

export type NormalizedMenuImportItem = Omit<MenuImportItem, "price" | "priceCents" | "currency" | "allergens" | "dietaryTags"> & {
  priceCents: number;
  currency: string;
  allergens: string[];
  dietaryTags: string[];
};

export type MenuImportPlan = {
  restaurantSlug: string;
  currency: string;
  categories: NormalizedMenuImportCategory[];
  items: NormalizedMenuImportItem[];
};

export type MenuImportValidationResult = {
  ok: boolean;
  errors: MenuImportError[];
  warnings: MenuImportWarning[];
  stats: {
    categories: number;
    items: number;
  };
};

export type MenuImportExecutionResult = MenuImportValidationResult & {
  applied: boolean;
  plan?: MenuImportPlan;
};

function normalizeKey(value: string): string {
  return value.trim().toLowerCase();
}

function addError(errors: MenuImportError[], code: string, path: string, message: string): void {
  errors.push({ code, path, message });
}

function addWarning(warnings: MenuImportWarning[], code: string, path: string, message: string): void {
  warnings.push({ code, path, message });
}

function isValidSlug(value: string): boolean {
  return /^[a-z0-9-]+$/.test(value);
}

function isValidKey(value: string): boolean {
  return /^[a-z0-9][a-z0-9-_]*$/.test(value);
}

function isValidSku(value: string): boolean {
  return /^[A-Z0-9][A-Z0-9-_]*$/.test(value);
}

function validateLocalizedCategoryText(
  translations: Partial<Record<MenuImportLocale, LocalizedCategoryText>> | undefined,
  path: string,
  errors: MenuImportError[]
): void {
  if (!translations) {
    addError(errors, "MISSING_TRANSLATIONS", path, "Translations are required for fr, en, and zh.");
    return;
  }
  for (const locale of MENU_IMPORT_LOCALES) {
    const row = translations[locale];
    if (!row?.name?.trim()) {
      addError(errors, "MISSING_TRANSLATION_NAME", `${path}.translations.${locale}.name`, "Translation name is required.");
    }
  }
}

function validateLocalizedMenuItemText(
  translations: Partial<Record<MenuImportLocale, LocalizedMenuItemText>> | undefined,
  path: string,
  errors: MenuImportError[]
): void {
  if (!translations) {
    addError(errors, "MISSING_TRANSLATIONS", path, "Translations are required for fr, en, and zh.");
    return;
  }
  for (const locale of MENU_IMPORT_LOCALES) {
    const row = translations[locale];
    if (!row?.name?.trim()) {
      addError(errors, "MISSING_TRANSLATION_NAME", `${path}.translations.${locale}.name`, "Translation name is required.");
    }
    if (!row?.description?.trim()) {
      addError(
        errors,
        "MISSING_TRANSLATION_DESCRIPTION",
        `${path}.translations.${locale}.description`,
        "Translation description is required for guest-facing menu items."
      );
    }
  }
}

function readPriceCents(item: MenuImportItem, path: string, errors: MenuImportError[]): number | null {
  if (item.priceCents === undefined && item.price === undefined) {
    addError(errors, "MISSING_PRICE", `${path}.price`, "Menu items must provide price or priceCents.");
    return null;
  }
  if (item.priceCents !== undefined) {
    if (!Number.isInteger(item.priceCents) || item.priceCents <= 0) {
      addError(errors, "INVALID_PRICE_CENTS", `${path}.priceCents`, "priceCents must be a positive integer.");
      return null;
    }
    if (item.price !== undefined) {
      try {
        const parsed = parseMoneyToCents(item.price);
        if (parsed !== item.priceCents) {
          addError(errors, "PRICE_MISMATCH", `${path}.price`, "price and priceCents do not match.");
        }
      } catch {
        addError(errors, "INVALID_PRICE", `${path}.price`, "price must use up to two decimals.");
      }
    }
    return item.priceCents;
  }
  try {
    const parsed = parseMoneyToCents(item.price as string | number);
    if (parsed <= 0) {
      addError(errors, "INVALID_PRICE", `${path}.price`, "price must be greater than zero.");
      return null;
    }
    return parsed;
  } catch {
    addError(errors, "INVALID_PRICE", `${path}.price`, "price must use up to two decimals.");
    return null;
  }
}

export function validateMenuImportDocument(
  document: MenuImportDocument,
  reference: MenuImportReference = DEFAULT_MENU_IMPORT_REFERENCE
): MenuImportValidationResult {
  const errors: MenuImportError[] = [];
  const warnings: MenuImportWarning[] = [];
  const taxRateNames = new Set(reference.taxRateNames);
  const allergenCodes = new Set(reference.allergenCodes);
  const dietaryTagCodes = new Set(reference.dietaryTagCodes);
  const categoryKeys = new Set<string>();
  const skuKeys = new Set<string>();
  const itemTranslationNamesByLocale = new Map<MenuImportLocale, Set<string>>();
  const categoryTranslationNamesByLocale = new Map<MenuImportLocale, Set<string>>();

  if (!document.restaurantSlug?.trim() || !isValidSlug(document.restaurantSlug)) {
    addError(errors, "INVALID_RESTAURANT_SLUG", "restaurantSlug", "restaurantSlug must be lowercase a-z, 0-9, or hyphen.");
  }
  if (document.currency && document.currency !== "EUR") {
    addWarning(warnings, "NON_EUR_CURRENCY", "currency", "MVP is designed for EUR; confirm before importing another currency.");
  }
  if (!Array.isArray(document.categories) || document.categories.length === 0) {
    addError(errors, "MISSING_CATEGORIES", "categories", "At least one category is required.");
  }
  if (!Array.isArray(document.items) || document.items.length === 0) {
    addError(errors, "MISSING_ITEMS", "items", "At least one menu item is required.");
  }

  document.categories?.forEach((category, index) => {
    const path = `categories[${index}]`;
    if (!category.key?.trim() || !isValidKey(category.key)) {
      addError(errors, "INVALID_CATEGORY_KEY", `${path}.key`, "Category key must use lowercase letters, numbers, hyphen, or underscore.");
    }
    const normalizedCategoryKey = normalizeKey(category.key ?? "");
    if (categoryKeys.has(normalizedCategoryKey)) {
      addError(errors, "DUPLICATE_CATEGORY_KEY", `${path}.key`, `Duplicate category key: ${category.key}`);
    }
    categoryKeys.add(normalizedCategoryKey);
    validateLocalizedCategoryText(category.translations, path, errors);
    for (const locale of MENU_IMPORT_LOCALES) {
      const name = category.translations?.[locale]?.name;
      if (!name) continue;
      const normalizedName = normalizeKey(name);
      const seen = categoryTranslationNamesByLocale.get(locale) ?? new Set<string>();
      if (seen.has(normalizedName)) {
        addError(errors, "DUPLICATE_CATEGORY_TRANSLATION", `${path}.translations.${locale}.name`, `Duplicate category name for ${locale}: ${name}`);
      }
      seen.add(normalizedName);
      categoryTranslationNamesByLocale.set(locale, seen);
    }
  });

  document.items?.forEach((item, index) => {
    const path = `items[${index}]`;
    if (!item.sku?.trim() || !isValidSku(item.sku)) {
      addError(errors, "INVALID_SKU", `${path}.sku`, "SKU must use uppercase letters, numbers, hyphen, or underscore.");
    }
    if (skuKeys.has(item.sku)) {
      addError(errors, "DUPLICATE_SKU", `${path}.sku`, `Duplicate SKU: ${item.sku}`);
    }
    skuKeys.add(item.sku);
    if (!categoryKeys.has(normalizeKey(item.categoryKey ?? ""))) {
      addError(errors, "UNKNOWN_CATEGORY", `${path}.categoryKey`, `Unknown category key: ${item.categoryKey}`);
    }
    readPriceCents(item, path, errors);
    if (!taxRateNames.has(item.taxRateName)) {
      addError(errors, "UNKNOWN_TAX_RATE", `${path}.taxRateName`, `Unknown tax rate: ${item.taxRateName}`);
    }
    if (item.spiceLevel !== undefined && (!Number.isInteger(item.spiceLevel) || item.spiceLevel < 0 || item.spiceLevel > 5)) {
      addError(errors, "INVALID_SPICE_LEVEL", `${path}.spiceLevel`, "spiceLevel must be an integer from 0 to 5.");
    }
    item.bundleChoices?.forEach((choiceGroup, choiceIndex) => {
      const choicePath = `${path}.bundleChoices[${choiceIndex}]`;
      if (!choiceGroup.name?.trim()) {
        addError(errors, "INVALID_BUNDLE_CHOICE", `${choicePath}.name`, "Bundle choice groups must have a name.");
      }
      if (!Array.isArray(choiceGroup.options) || choiceGroup.options.length === 0) {
        addError(errors, "INVALID_BUNDLE_CHOICE_OPTIONS", `${choicePath}.options`, "Bundle choice groups must have at least one option.");
      }
      for (const [optionIndex, option] of (choiceGroup.options ?? []).entries()) {
        if (!option.name?.trim()) {
          addError(errors, "INVALID_BUNDLE_CHOICE_OPTION", `${choicePath}.options[${optionIndex}].name`, "Bundle choice option name is required.");
        }
        if (option.priceDeltaCents !== undefined && !Number.isInteger(option.priceDeltaCents)) {
          addError(
            errors,
            "INVALID_BUNDLE_CHOICE_PRICE_DELTA",
            `${choicePath}.options[${optionIndex}].priceDeltaCents`,
            "Bundle choice price delta must be an integer number of cents."
          );
        }
      }
    });
    for (const allergenCode of item.allergens ?? []) {
      if (!allergenCodes.has(allergenCode)) {
        addError(errors, "UNKNOWN_ALLERGEN", `${path}.allergens`, `Unknown allergen code: ${allergenCode}`);
      }
    }
    for (const tagCode of item.dietaryTags ?? []) {
      if (!dietaryTagCodes.has(tagCode)) {
        addError(errors, "UNKNOWN_DIETARY_TAG", `${path}.dietaryTags`, `Unknown dietary tag code: ${tagCode}`);
      }
    }
    validateLocalizedMenuItemText(item.translations, path, errors);
    for (const locale of MENU_IMPORT_LOCALES) {
      const name = item.translations?.[locale]?.name;
      if (!name) continue;
      const normalizedName = normalizeKey(name);
      const seen = itemTranslationNamesByLocale.get(locale) ?? new Set<string>();
      if (seen.has(normalizedName)) {
        addError(errors, "DUPLICATE_ITEM_TRANSLATION", `${path}.translations.${locale}.name`, `Duplicate menu item name for ${locale}: ${name}`);
      }
      seen.add(normalizedName);
      itemTranslationNamesByLocale.set(locale, seen);
    }
  });

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: {
      categories: document.categories?.length ?? 0,
      items: document.items?.length ?? 0
    }
  };
}

export function buildMenuImportPlan(document: MenuImportDocument): MenuImportPlan {
  const currency = document.currency ?? "EUR";
  return {
    restaurantSlug: document.restaurantSlug,
    currency,
    categories: document.categories.map((category) => ({
      key: category.key,
      sortOrder: category.sortOrder ?? 0,
      isActive: category.isActive ?? true,
      translations: category.translations
    })),
    items: document.items.map((item) => ({
      ...item,
      priceCents: item.priceCents ?? parseMoneyToCents(item.price as string | number),
      currency: item.currency ?? currency,
      allergens: item.allergens ?? [],
      dietaryTags: item.dietaryTags ?? []
    }))
  };
}

export async function executeMenuImport(
  document: MenuImportDocument,
  options: {
    reference?: MenuImportReference;
    apply?: boolean;
    write?: (plan: MenuImportPlan) => Promise<void>;
  } = {}
): Promise<MenuImportExecutionResult> {
  const validation = validateMenuImportDocument(document, options.reference ?? DEFAULT_MENU_IMPORT_REFERENCE);
  if (!validation.ok) {
    return { ...validation, applied: false };
  }
  const plan = buildMenuImportPlan(document);
  if (options.apply) {
    if (!options.write) {
      throw new Error("Menu import apply requires a write function.");
    }
    await options.write(plan);
  }
  return {
    ...validation,
    applied: Boolean(options.apply),
    plan
  };
}

export async function loadMenuImportReferenceFromDatabase(
  prisma: PrismaClient,
  restaurantSlug: string
): Promise<MenuImportReference> {
  const restaurant = await prisma.restaurant.findUnique({ where: { slug: restaurantSlug }, select: { id: true } });
  if (!restaurant) {
    throw new Error(`Restaurant not found: ${restaurantSlug}`);
  }
  const [taxRates, allergens, dietaryTags] = await Promise.all([
    prisma.taxRate.findMany({
      where: {
        active: true,
        OR: [{ restaurantId: restaurant.id }, { restaurantId: null }]
      },
      select: { name: true }
    }),
    prisma.allergen.findMany({ select: { code: true } }),
    prisma.dietaryTag.findMany({ select: { code: true } })
  ]);
  return {
    taxRateNames: taxRates.map((row) => row.name),
    allergenCodes: allergens.map((row) => row.code),
    dietaryTagCodes: dietaryTags.map((row) => row.code)
  };
}

export async function applyMenuImport(prisma: PrismaClient, plan: MenuImportPlan): Promise<void> {
  const restaurant = await prisma.restaurant.findUnique({ where: { slug: plan.restaurantSlug } });
  if (!restaurant) {
    throw new Error(`Restaurant not found: ${plan.restaurantSlug}`);
  }

  const [taxRates, allergens, dietaryTags] = await Promise.all([
    prisma.taxRate.findMany({
      where: {
        active: true,
        OR: [{ restaurantId: restaurant.id }, { restaurantId: null }]
      }
    }),
    prisma.allergen.findMany(),
    prisma.dietaryTag.findMany()
  ]);
  const taxRateByName = new Map(taxRates.map((row) => [row.name, row]));
  const allergenByCode = new Map(allergens.map((row) => [row.code, row]));
  const dietaryTagByCode = new Map(dietaryTags.map((row) => [row.code, row]));
  const categoryIdByKey = new Map<string, string>();

  for (const category of plan.categories) {
    const existing = await prisma.category.findFirst({
      where: {
        restaurantId: restaurant.id,
        translations: { some: { locale: "fr", name: category.translations.fr.name } }
      }
    });
    const savedCategory = existing
      ? await prisma.category.update({
          where: { id: existing.id },
          data: { sortOrder: category.sortOrder, isActive: category.isActive }
        })
      : await prisma.category.create({
          data: {
            restaurantId: restaurant.id,
            sortOrder: category.sortOrder,
            isActive: category.isActive
          }
        });

    for (const locale of MENU_IMPORT_LOCALES) {
      await prisma.categoryTranslation.upsert({
        where: { categoryId_locale: { categoryId: savedCategory.id, locale } },
        update: {
          name: category.translations[locale].name,
          description: category.translations[locale].description
        },
        create: {
          categoryId: savedCategory.id,
          locale,
          name: category.translations[locale].name,
          description: category.translations[locale].description
        }
      });
    }
    categoryIdByKey.set(category.key, savedCategory.id);
  }

  for (const item of plan.items) {
    const categoryId = categoryIdByKey.get(item.categoryKey);
    const taxRate = taxRateByName.get(item.taxRateName);
    if (!categoryId) throw new Error(`Category missing from import plan: ${item.categoryKey}`);
    if (!taxRate) throw new Error(`Tax rate missing from database: ${item.taxRateName}`);

    const savedItem = await prisma.menuItem.upsert({
      where: { restaurantId_sku: { restaurantId: restaurant.id, sku: item.sku } },
      update: {
        categoryId,
        basePriceCents: item.priceCents,
        currency: item.currency,
        taxRateId: taxRate.id,
        sortOrder: item.sortOrder ?? 0,
        isActive: item.flags?.isActive ?? true,
        isSoldOut: item.flags?.isSoldOut ?? false,
        isRecommended: item.flags?.isRecommended ?? false,
        isSignature: item.flags?.isSignature ?? false,
        isNew: item.flags?.isNew ?? false,
        isAlcohol: item.flags?.isAlcohol ?? false,
        spiceLevel: item.spiceLevel ?? 0,
        sweetness: item.sweetness ?? null,
        saltiness: item.saltiness ?? null,
        sourness: item.sourness ?? null,
        richness: item.richness ?? null,
        lightness: item.lightness ?? null,
        recommendedServings: item.recommendedServings ?? null,
        estimatedPrepMinutes: item.estimatedPrepMinutes ?? null,
        suitableForKids: item.suitableForKids ?? false,
        suitableForSharing: item.suitableForSharing ?? false,
        recommendationWeight: item.recommendationWeight ?? null
      },
      create: {
        restaurantId: restaurant.id,
        categoryId,
        sku: item.sku,
        basePriceCents: item.priceCents,
        currency: item.currency,
        taxRateId: taxRate.id,
        sortOrder: item.sortOrder ?? 0,
        isActive: item.flags?.isActive ?? true,
        isSoldOut: item.flags?.isSoldOut ?? false,
        isRecommended: item.flags?.isRecommended ?? false,
        isSignature: item.flags?.isSignature ?? false,
        isNew: item.flags?.isNew ?? false,
        isAlcohol: item.flags?.isAlcohol ?? false,
        spiceLevel: item.spiceLevel ?? 0,
        sweetness: item.sweetness ?? null,
        saltiness: item.saltiness ?? null,
        sourness: item.sourness ?? null,
        richness: item.richness ?? null,
        lightness: item.lightness ?? null,
        recommendedServings: item.recommendedServings ?? null,
        estimatedPrepMinutes: item.estimatedPrepMinutes ?? null,
        suitableForKids: item.suitableForKids ?? false,
        suitableForSharing: item.suitableForSharing ?? false,
        recommendationWeight: item.recommendationWeight ?? null
      }
    });

    await Promise.all([
      prisma.menuItemTranslation.deleteMany({ where: { menuItemId: savedItem.id } }),
      prisma.menuItemImage.deleteMany({ where: { menuItemId: savedItem.id } }),
      prisma.menuItemAllergen.deleteMany({ where: { menuItemId: savedItem.id } }),
      prisma.menuItemTag.deleteMany({ where: { menuItemId: savedItem.id } })
    ]);

    const oldModifierLinks = await prisma.menuItemModifier.findMany({
      where: { menuItemId: savedItem.id },
      select: { modifierId: true }
    });
    if (oldModifierLinks.length > 0) {
      await prisma.modifier.deleteMany({
        where: {
          restaurantId: restaurant.id,
          id: { in: oldModifierLinks.map((link) => link.modifierId) }
        }
      });
    }

    await prisma.menuItemTranslation.createMany({
      data: MENU_IMPORT_LOCALES.map((locale) => ({
        menuItemId: savedItem.id,
        locale,
        name: item.translations[locale].name,
        description: item.translations[locale].description,
        highlights: item.translations[locale].highlights,
        recommendationReason: item.translations[locale].recommendationReason,
        imageAlt: item.translations[locale].imageAlt
      }))
    });

    if (item.image?.url) {
      await prisma.menuItemImage.create({
        data: {
          menuItemId: savedItem.id,
          url: item.image.url,
          alt: item.image.alt?.fr ?? item.translations.fr.imageAlt ?? item.translations.fr.name,
          sortOrder: 0,
          isPrimary: true
        }
      });
    }

    for (const allergenCode of item.allergens) {
      const allergen = allergenByCode.get(allergenCode);
      if (!allergen) throw new Error(`Allergen missing from database: ${allergenCode}`);
      await prisma.menuItemAllergen.create({ data: { menuItemId: savedItem.id, allergenId: allergen.id } });
    }
    for (const tagCode of item.dietaryTags) {
      const tag = dietaryTagByCode.get(tagCode);
      if (!tag) throw new Error(`Dietary tag missing from database: ${tagCode}`);
      await prisma.menuItemTag.create({ data: { menuItemId: savedItem.id, tagId: tag.id } });
    }

    for (const choiceGroup of item.bundleChoices ?? []) {
      await prisma.modifier.create({
        data: {
          restaurantId: restaurant.id,
          name: choiceGroup.name,
          type: choiceGroup.type ?? "single_choice",
          isRequired: choiceGroup.isRequired ?? true,
          minChoices: choiceGroup.minChoices ?? 1,
          maxChoices: choiceGroup.maxChoices ?? 1,
          options: {
            create: choiceGroup.options.map((option, optionIndex) => ({
              name: option.name,
              priceDeltaCents: option.priceDeltaCents ?? 0,
              isActive: option.isActive ?? true,
              sortOrder: option.sortOrder ?? optionIndex
            }))
          },
          menuItems: {
            create: {
              menuItemId: savedItem.id
            }
          }
        }
      });
    }
  }
}
