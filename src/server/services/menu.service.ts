import { normalizeLocale, pickTranslation } from "@/lib/i18n";
import {
  findMenuItemDetail as findMenuItemDetailRecord,
  findMenuItemForOrderValidation,
  findPublicMenuByRestaurantSlug,
  listRecommendedItems as listRecommendedItemRecords
} from "@/server/repositories/menu.repository";
import { DomainError } from "@/server/services/order.service";
import { assertMenuPublishableForPublicAccess } from "@/server/services/menu-publish-gate.service";
import type {
  PublicAllergenDTO,
  PublicDietaryTagDTO,
  PublicMenuDTO,
  PublicMenuItemDTO,
  PublicMenuModifierDTO
} from "@/types/public-menu";

type Translation = {
  locale: string;
  name: string;
  description?: string | null;
  highlights?: string | null;
  recommendationReason?: string | null;
  imageAlt?: string | null;
};

function mapAllergen(allergen: { code: string; nameFr: string; nameEn: string; nameZh: string; isEuMajor: boolean }, locale: string): PublicAllergenDTO {
  const name = locale === "en" ? allergen.nameEn : locale === "zh" ? allergen.nameZh : allergen.nameFr;
  return { code: allergen.code, name, isEuMajor: allergen.isEuMajor };
}

function mapDietaryTag(tag: { code: string; nameFr: string; nameEn: string; nameZh: string; kind: string }, locale: string): PublicDietaryTagDTO {
  const name = locale === "en" ? tag.nameEn : locale === "zh" ? tag.nameZh : tag.nameFr;
  return { code: tag.code, name, kind: tag.kind };
}

function mapModifier(input: {
  modifier: {
    id: string;
    name: string;
    type: string;
    isRequired: boolean;
    minChoices: number;
    maxChoices: number;
    options: Array<{ id: string; name: string; priceDeltaCents: number; isActive: boolean; sortOrder: number }>;
  };
}): PublicMenuModifierDTO {
  return {
    id: input.modifier.id,
    name: input.modifier.name,
    type: input.modifier.type,
    isRequired: input.modifier.isRequired,
    minChoices: input.modifier.minChoices,
    maxChoices: input.modifier.maxChoices,
    options: input.modifier.options
      .filter((option) => option.isActive)
      .map((option) => ({
        id: option.id,
        name: option.name,
        priceDeltaCents: option.priceDeltaCents,
        isActive: option.isActive,
        sortOrder: option.sortOrder
      }))
  };
}

function mapPublicMenuItem(
  item: {
    id: string;
    categoryId: string;
    basePriceCents: number;
    currency: string;
    taxRate: { rate: { toString(): string } | string };
    translations: Translation[];
    images?: Array<{ url: string; alt?: string | null; isPrimary?: boolean | null }>;
    isSoldOut: boolean;
    isRecommended: boolean;
    isSignature: boolean;
    isNew: boolean;
    isAlcohol: boolean;
    spiceLevel: number;
    suitableForKids: boolean;
    suitableForSharing: boolean;
    recommendedServings?: number | null;
    estimatedPrepMinutes?: number | null;
    allergens: Array<{ allergen: { code: string; nameFr: string; nameEn: string; nameZh: string; isEuMajor: boolean } }>;
    tags: Array<{ tag: { code: string; nameFr: string; nameEn: string; nameZh: string; kind: string } }>;
    modifiers?: Array<{
      modifier: {
        id: string;
        name: string;
        type: string;
        isRequired: boolean;
        minChoices: number;
        maxChoices: number;
        options: Array<{ id: string; name: string; priceDeltaCents: number; isActive: boolean; sortOrder: number }>;
      };
    }>;
  },
  locale: string
): PublicMenuItemDTO {
  const translation = pickTranslation(item.translations, locale);
  const primaryImage = item.images?.find((image) => image.isPrimary) ?? item.images?.[0] ?? null;
  return {
    id: item.id,
    categoryId: item.categoryId,
    name: translation?.name ?? "Unnamed item",
    description: translation?.description ?? "",
    highlights: translation?.highlights ?? null,
    recommendationReason: translation?.recommendationReason ?? null,
    imageUrl: primaryImage?.url ?? null,
    imageAlt: primaryImage?.alt ?? translation?.imageAlt ?? translation?.name ?? null,
    priceCents: item.basePriceCents,
    currency: item.currency,
    taxRate: item.taxRate.rate.toString(),
    isSoldOut: item.isSoldOut,
    isRecommended: item.isRecommended,
    isSignature: item.isSignature,
    isNew: item.isNew,
    isAlcohol: item.isAlcohol,
    spiceLevel: item.spiceLevel,
    suitableForKids: item.suitableForKids,
    suitableForSharing: item.suitableForSharing,
    recommendedServings: item.recommendedServings ?? null,
    estimatedPrepMinutes: item.estimatedPrepMinutes ?? null,
    allergens: item.allergens.map(({ allergen }) => mapAllergen(allergen, locale)),
    dietaryTags: item.tags.map(({ tag }) => mapDietaryTag(tag, locale)),
    modifiers: (item.modifiers ?? []).map(mapModifier).filter((modifier) => modifier.options.length > 0)
  };
}

export async function getPublicMenu(restaurantSlug: string, locale: string): Promise<PublicMenuDTO> {
  const normalizedLocale = normalizeLocale(locale);
  await assertMenuPublishableForPublicAccess({ restaurantSlug });
  const restaurant = await findPublicMenuByRestaurantSlug(restaurantSlug);
  if (!restaurant || !restaurant.isActive) {
    throw new DomainError("NOT_FOUND", "Restaurant not found");
  }
  const categories = restaurant.categories.map((category) => {
    const categoryTranslation = pickTranslation(category.translations, normalizedLocale);
    return {
      id: category.id,
      name: categoryTranslation?.name ?? "Unnamed category",
      description: categoryTranslation?.description ?? null,
      sortOrder: category.sortOrder,
      items: category.items.map((item) => mapPublicMenuItem(item, normalizedLocale))
    };
  });
  const recommendedItems = (await listRecommendedItemRecords(restaurant.id)).map((item) =>
    mapPublicMenuItem(item, normalizedLocale)
  );
  return {
    restaurant: {
      id: restaurant.id,
      slug: restaurant.slug,
      name: restaurant.name,
      defaultLocale: restaurant.defaultLocale,
      supportedLocales: restaurant.supportedLocales,
      currency: restaurant.currency,
      timezone: restaurant.timezone
    },
    categories,
    recommendedItems
  };
}

export async function getMenuItemDetail(itemId: string, locale: string): Promise<PublicMenuItemDTO> {
  const item = await findMenuItemDetailRecord(itemId);
  if (!item || !item.isActive) {
    throw new DomainError("NOT_FOUND", "Menu item not found");
  }
  return mapPublicMenuItem(item, normalizeLocale(locale));
}

export async function validateMenuItemAvailable(itemId: string) {
  const item = await findMenuItemForOrderValidation(itemId);
  if (!item || !item.isActive) {
    throw new DomainError("MENU_ITEM_UNAVAILABLE", "Menu item is not available");
  }
  if (item.isSoldOut) {
    throw new DomainError("SOLD_OUT", "Menu item is sold out");
  }
  return item;
}

export async function getRecommendedItems(restaurantId: string, locale: string): Promise<PublicMenuItemDTO[]> {
  const normalizedLocale = normalizeLocale(locale);
  const items = await listRecommendedItemRecords(restaurantId);
  return items.map((item) => mapPublicMenuItem(item, normalizedLocale));
}
