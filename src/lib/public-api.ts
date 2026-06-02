import type { ApiResponse } from "@/types/api";
import type { PublicMenuDTO, PublicRestaurantDTO, TableSessionDTO } from "@/types/public-menu";
import type { CreateOrderInput, CreateOrderResultDTO, PublicOrderStatusDTO } from "@/types/order";
import type { RecommendationRequestDTO, RecommendationResponseDTO } from "@/types/recommendation";

export class ApiClientError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {})
    }
  });
  const payload = (await response.json()) as ApiResponse<T>;
  if ("error" in payload) {
    throw new ApiClientError(payload.error.code, payload.error.message, payload.error.details);
  }
  return payload.data;
}

export function getPublicRestaurant(slug: string) {
  return request<PublicRestaurantDTO>(`/api/public/restaurants/${encodeURIComponent(slug)}`);
}

export function getPublicMenu(slug: string, locale: string) {
  return request<PublicMenuDTO>(`/api/public/restaurants/${encodeURIComponent(slug)}/menu?locale=${encodeURIComponent(locale)}`);
}

export function createTableSession(restaurantSlug: string, tableCode: string) {
  return request<TableSessionDTO>("/api/public/table-sessions", {
    method: "POST",
    body: JSON.stringify({ restaurantSlug, tableCode })
  });
}

export function submitOrder(input: CreateOrderInput) {
  return request<CreateOrderResultDTO>("/api/public/orders", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export function getStructuredRecommendations(input: RecommendationRequestDTO) {
  return request<RecommendationResponseDTO>("/api/public/recommendations", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export function getPublicOrder(orderCode: string) {
  return request<PublicOrderStatusDTO>(`/api/public/orders/${encodeURIComponent(orderCode)}`);
}
