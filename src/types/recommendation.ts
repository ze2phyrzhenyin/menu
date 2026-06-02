import type { CartModifier } from "@/types/cart";
import type { PublicAllergenDTO, PublicDietaryTagDTO } from "@/types/public-menu";

export type RecommendationLanguage = "fr" | "en" | "zh";

export type RecommendationPreference =
  | "signature"
  | "recommended"
  | "not_too_spicy"
  | "light"
  | "sharing"
  | "vegetarian"
  | "vegetable";

export interface RecommendationRequestDTO {
  restaurantSlug: string;
  tableCode?: string;
  sessionToken?: string;
  locale: RecommendationLanguage;
  text?: string;
  peopleCount?: number;
  budgetCents?: number;
  avoid?: string[];
  avoidAllergens?: string[];
  preferences?: string[];
  wantsSignature?: boolean;
  maxSpiceLevel?: number;
}

export interface NormalizedRecommendationCriteriaDTO {
  peopleCount: number;
  budgetCents: number | null;
  avoid: string[];
  avoidAllergens: string[];
  preferences: RecommendationPreference[];
  wantsSignature: boolean;
  maxSpiceLevel: number | null;
  language: RecommendationLanguage;
  unsupportedAvoidTerms: string[];
}

export interface RecommendationPlanItemDTO {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  currency: string;
  selectedModifiers: CartModifier[];
  allergens: PublicAllergenDTO[];
  dietaryTags: PublicDietaryTagDTO[];
  spiceLevel: number;
}

export interface RecommendationPlanDTO {
  id: string;
  title: string;
  totalCents: number;
  currency: string;
  reason: string;
  allergenNotice: string;
  items: RecommendationPlanItemDTO[];
  quickActions: Array<"cheaper" | "less_spicy" | "remove_ingredient" | "add_vegetable">;
}

export interface RecommendationResponseDTO {
  criteria: NormalizedRecommendationCriteriaDTO;
  plans: RecommendationPlanDTO[];
  warnings: string[];
}
