export const SUPPORTED_LOCALES = ["fr", "en", "zh"] as const;
export const DEFAULT_LOCALE = "fr";
export const DEFAULT_CURRENCY = "EUR";
export const DEFAULT_TIMEZONE = "Europe/Paris";

export const ORDER_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "SERVED",
  "CANCELLED",
  "REJECTED"
] as const;

export const ORDER_ITEM_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "SERVED",
  "CANCELLED",
  "UNAVAILABLE"
] as const;

export const PAYMENT_STATUSES = [
  "NOT_REQUIRED",
  "UNPAID",
  "PENDING",
  "AUTHORIZED",
  "PAID",
  "FAILED",
  "REFUNDED",
  "PARTIALLY_REFUNDED"
] as const;

export const TABLE_SESSION_STATUSES = ["OPEN", "CLOSED", "EXPIRED"] as const;

export const MVP_BOUNDARIES = {
  onlinePayment: false,
  stripe: false,
  fullPos: false,
  posIntegration: false,
  complexAi: false,
  membership: false,
  delivery: false,
  electronicReceipt: false
} as const;
