import type { PublicMenuItemDTO } from "@/types/public-menu";

export interface CartModifier {
  modifierOptionId: string;
  name: string;
  priceDeltaCents: number;
}

export interface CartItem {
  cartLineId: string;
  menuItemId: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  currency: string;
  taxRate?: string;
  note?: string;
  selectedModifiers: CartModifier[];
  isSoldOutSnapshot: boolean;
}

export interface CartState {
  restaurantSlug: string;
  tableCode: string;
  sessionToken: string;
  locale: string;
  items: CartItem[];
  subtotalCents: number;
  taxEstimateCents: number;
  grandTotalCents: number;
}

export type CartMenuItemInput = Pick<
  PublicMenuItemDTO,
  "id" | "name" | "priceCents" | "currency" | "taxRate" | "isSoldOut"
>;
