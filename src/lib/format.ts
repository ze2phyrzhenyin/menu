import type { PublicAllergenDTO } from "@/types/public-menu";

const orderStatusLabels = {
  fr: {
    PENDING: "En attente",
    SUBMITTED: "Envoyee, en attente de confirmation",
    ACCEPTED: "Confirmee par le restaurant",
    PREPARING: "En preparation",
    READY: "Prete",
    SERVED: "Servie",
    REJECTED: "Refusee",
    CANCELLED: "Annulee",
    UNAVAILABLE: "Indisponible"
  },
  en: {
    PENDING: "Pending",
    SUBMITTED: "Submitted, waiting for confirmation",
    ACCEPTED: "Accepted by the restaurant",
    PREPARING: "Preparing",
    READY: "Ready",
    SERVED: "Served",
    REJECTED: "Rejected",
    CANCELLED: "Cancelled",
    UNAVAILABLE: "Unavailable"
  },
  zh: {
    PENDING: "待处理",
    SUBMITTED: "已提交，等待餐厅确认",
    ACCEPTED: "餐厅已确认",
    PREPARING: "厨房制作中",
    READY: "菜品已完成",
    SERVED: "已送达",
    REJECTED: "餐厅已拒绝",
    CANCELLED: "订单已取消",
    UNAVAILABLE: "不可供应"
  }
} as const;

function normalizeIntlLocale(locale: string) {
  return locale === "zh" ? "zh-CN" : locale === "en" ? "en-US" : "fr-FR";
}

export function formatCurrency(cents: number, currency: string, locale: string) {
  return new Intl.NumberFormat(normalizeIntlLocale(locale), {
    style: "currency",
    currency
  }).format(cents / 100);
}

export function formatOrderStatus(status: string, locale: string) {
  const key = status as keyof typeof orderStatusLabels.fr;
  const labels = locale === "zh" ? orderStatusLabels.zh : locale === "en" ? orderStatusLabels.en : orderStatusLabels.fr;
  return labels[key] ?? status;
}

export function formatAllergenName(allergen: PublicAllergenDTO) {
  return allergen.name;
}

export function formatDateTime(date: string | Date | null | undefined, locale: string) {
  if (!date) return "";
  return new Intl.DateTimeFormat(normalizeIntlLocale(locale), {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(date));
}
