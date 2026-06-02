export interface PublicRestaurantDTO {
  id: string;
  slug: string;
  name: string;
  defaultLocale: string;
  supportedLocales: string[];
  currency: string;
  timezone: string;
}

export interface PublicAllergenDTO {
  code: string;
  name: string;
  isEuMajor: boolean;
}

export interface PublicDietaryTagDTO {
  code: string;
  name: string;
  kind: string;
}

export interface PublicMenuModifierOptionDTO {
  id: string;
  name: string;
  priceDeltaCents: number;
  isActive: boolean;
  sortOrder: number;
}

export interface PublicMenuModifierDTO {
  id: string;
  name: string;
  type: string;
  isRequired: boolean;
  minChoices: number;
  maxChoices: number;
  options: PublicMenuModifierOptionDTO[];
}

export interface PublicMenuItemDTO {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  highlights?: string | null;
  recommendationReason?: string | null;
  imageUrl?: string | null;
  imageAlt?: string | null;
  priceCents: number;
  currency: string;
  taxRate: string;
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
  allergens: PublicAllergenDTO[];
  dietaryTags: PublicDietaryTagDTO[];
  modifiers: PublicMenuModifierDTO[];
}

export interface PublicCategoryDTO {
  id: string;
  name: string;
  description?: string | null;
  sortOrder: number;
  items: PublicMenuItemDTO[];
}

export interface PublicMenuDTO {
  restaurant: PublicRestaurantDTO;
  categories: PublicCategoryDTO[];
  recommendedItems: PublicMenuItemDTO[];
}

export interface TableSessionDTO {
  id: string;
  tableId: string;
  tableCode: string;
  tableLabel: string;
  sessionToken: string;
  status: string;
  expiresAt?: string | null;
}
