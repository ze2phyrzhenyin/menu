export interface CreateOrderItemInput {
  menuItemId: string;
  quantity: number;
  customerNote?: string;
  modifiers: string[];
}

export interface CreateOrderInput {
  restaurantSlug: string;
  tableCode: string;
  sessionToken: string;
  clientRequestId?: string;
  locale: string;
  customerNote?: string;
  items: CreateOrderItemInput[];
}

export interface CreateOrderResultDTO {
  orderCode: string;
  status: string;
  redirectUrl: string;
}

export interface PublicOrderStatusItemDTO {
  id: string;
  name: string;
  quantity: number;
  status: string;
  customerNote?: string | null;
  modifiers: Array<{
    name: string;
    priceDeltaCents: number;
  }>;
  unitPriceCentsAtOrder: number;
  taxRateAtOrder: string;
  taxAmountCents: number;
  totalPriceCents: number;
}

export interface PublicOrderStatusDTO {
  orderCode: string;
  restaurantName: string;
  tableLabel: string;
  status: string;
  statusReason?: string | null;
  paymentStatus: string;
  submittedAt?: string | null;
  acceptedAt?: string | null;
  rejectedAt?: string | null;
  servedAt?: string | null;
  cancelledAt?: string | null;
  items: PublicOrderStatusItemDTO[];
  subtotalCents: number;
  taxTotalCents: number;
  serviceFeeCents: number;
  discountCents: number;
  grandTotalCents: number;
  currency: string;
}
