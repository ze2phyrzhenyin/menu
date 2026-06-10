"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { localizedTranslationName, opsT, type OpsDictionaryKey } from "@/i18n/ops";
import { buildFocusedReviewHref, parseFocusedReviewItemIds } from "@/lib/admin-review-focus";
import { latestRecommendationTaggingAuditSummary } from "@/lib/admin-tagging-audit-summary";
import { formatCurrency, formatDateTime, formatOrderStatus } from "@/lib/format";
import { menuChoiceReviewFlags, type MenuChoiceReviewModifier } from "@/lib/menu-choice-review";
import { RECOMMENDATION_READINESS_CATALOG } from "@/lib/recommendation-readiness-catalog";
import { parseMoneyToCents } from "@/lib/validation";
import { InvitationPanel, LoginForm, LogoutButton, MfaSetupPanel, PasswordChangeForm, SessionManagementPanel } from "@/components/auth";
import { QRCodePreview } from "@/components/admin/QRCodePreview";
import { OpsLanguageSwitcher } from "@/components/layout/OpsLanguageSwitcher";

type Locale = "fr" | "en" | "zh";

type AdminCategory = {
  id: string;
  sortOrder: number;
  translations: Array<{ locale: Locale; name: string; description?: string | null }>;
};

type AdminTaxRate = {
  id: string;
  name: string;
  rate: string;
};

type AdminAllergen = {
  id: string;
  code: string;
  nameFr: string;
  nameEn: string;
  nameZh: string;
  isEuMajor: boolean;
};

type AdminDietaryTag = {
  id: string;
  code: string;
  nameFr: string;
  nameEn: string;
  nameZh: string;
  kind: string;
};

type ComplianceReviewStatus = "NEEDS_REVIEW" | "CONFIRMED" | "REJECTED";

type ComplianceReview = {
  allergenStatus: ComplianceReviewStatus;
  dietaryTagStatus: ComplianceReviewStatus;
  tvaStatus: ComplianceReviewStatus;
  notes?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: { name: string; email: string; role: string } | null;
};

type AdminTable = {
  id: string;
  code: string;
  label: string;
  zone?: string | null;
  seats?: number | null;
  isActive: boolean;
};

type AdminTableSession = {
  id: string;
  status: string;
  openedAt: string;
  expiresAt?: string | null;
  ageMinutes: number;
  needsAttention: boolean;
  table: { id: string; code: string; label: string; zone?: string | null };
  orderCount: number;
  activeOrderCount: number;
  latestOrder: { id: string; orderCode: string; status: string; submittedAt?: string | null; updatedAt: string } | null;
};

type AdminMenuItem = {
  id: string;
  sku?: string | null;
  basePriceCents: number;
  currency: string;
  isActive: boolean;
  isSoldOut: boolean;
  isRecommended: boolean;
  isSignature: boolean;
  isNew: boolean;
  isAlcohol: boolean;
  spiceLevel: number;
  translations: Array<{ locale: Locale; name: string; description: string }>;
  category: { translations: Array<{ locale: Locale; name: string }> };
  taxRate: AdminTaxRate;
  allergens: Array<{ allergen: AdminAllergen }>;
  tags: Array<{ tag: AdminDietaryTag }>;
  modifiers?: Array<{ modifier: MenuChoiceReviewModifier }>;
  complianceReview?: ComplianceReview | null;
};

type AdminQRCode = {
  id: string;
  code: string;
  url: string;
  status: string;
  lastUsedAt?: string | null;
  table: { code: string; label: string; zone?: string | null };
};

type AdminPublicationStatus = {
  currentChecksum: string;
  currentSnapshotLocked: boolean;
  currentPublication: { id: string; version: number; checksum: string; createdAt: string } | null;
  latestPublication: { id: string; version: number; checksum: string; createdAt: string } | null;
  drift?: {
    status: "no_locked_version" | "current_locked" | "changed_since_latest";
    message: string;
    qrPrintRecommendation: "lock_menu_before_printing" | "safe_to_print_locked_version" | "no_locked_version";
    latestVersion: number | null;
    lockedVersion: number | null;
    counts: {
      currentItems: number;
      changedItems: number;
      addedItems: number;
      removedItems: number;
    };
  };
};

type AdminUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
};

type AdminAuditLog = {
  id: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: unknown;
  createdAt: string;
  user?: { name: string; email: string; role: string } | null;
};

type AdminOrder = {
  id: string;
  orderCode: string;
  status: string;
  paymentStatus: string;
  tableCode: string;
  tableLabel: string;
  tableSessionStatus?: string | null;
  submittedAt: string;
  updatedAt: string;
  customerNote?: string | null;
  statusReason?: string | null;
  subtotalCents: number;
  taxTotalCents: number;
  grandTotalCents: number;
  currency: string;
  items: Array<{
    id: string;
    name: string;
    quantity: number;
    status: string;
    totalPriceCents: number;
    customerNote?: string | null;
    modifiers: Array<{ name: string; priceDeltaCents: number }>;
  }>;
};

type Reports = {
  orders: number;
  menuItems: number;
  openSessions: number;
  activeOrders?: number;
  submittedOrders?: number;
  acceptedOrders?: number;
  preparingOrders?: number;
  readyOrders?: number;
  attentionOrders?: number;
  longSessions?: number;
  avgAcceptMinutes?: number | null;
  avgServeMinutes?: number | null;
};

type RecommendationReadinessTerm = {
  key: string;
  type: "dietary_tag" | "allergen" | "allergen_group";
  field: "avoid" | "avoidAllergens";
  labelFr: string;
  labelEn: string;
  labelZh: string;
  descriptionEn: string;
  matchingExamples: string[];
  requiredCodes: string[];
  existingCodes: string[];
  missingCodes: string[];
  ready: boolean;
};

type RecommendationReadiness = {
  ready: boolean;
  totalTerms: number;
  readyTerms: number;
  missingTerms: number;
  terms: RecommendationReadinessTerm[];
};

type RecommendationTaggingCandidate = {
  menuItemId: string;
  sku: string | null;
  nameFr: string;
  categoryNameFr: string;
  descriptionFr: string | null;
  isActive: boolean;
  isSoldOut: boolean;
  priceCents: number;
  currency: string;
  matchedTerms: string[];
  existingCodes: string[];
  missingCodes: string[];
  alreadyComplete: boolean;
};

type RecommendationTagging = {
  term: {
    key: string;
    labelFr: string;
    labelEn: string;
    labelZh: string;
    field: "avoid" | "avoidAllergens";
    requiredCodes: string[];
    matchingExamples: string[];
    missingStructuredCodes: string[];
  };
  candidates: RecommendationTaggingCandidate[];
};

type RecommendationAuditRequest = {
  id: string;
  createdAt: string;
  locale: string;
  partySize?: number | null;
  budgetCents?: number | null;
  tableSession: {
    id: string;
    status: string;
    tableCode: string;
    tableLabel: string;
  } | null;
  criteria: {
    peopleCount?: number | null;
    budgetCents?: number | null;
    avoid: string[];
    avoidAllergens: string[];
    preferences: string[];
    wantsSignature: boolean;
    maxSpiceLevel?: number | null;
    language?: string | null;
  };
  results: Array<{
    id: string;
    menuItemIds: string[];
    explanation: string;
    createdAt: string;
    feedback: RecommendationResultFeedback | null;
  }>;
};

type RecommendationAuditRetentionPolicy = {
  retentionDays: number;
  maxRecordsPerRestaurant: number;
  defaultListLimit: number;
  maxListLimit: number;
};

type RecommendationFeedbackStatus = "useful" | "not_useful";
type RecommendationFeedbackFilterStatus = "all" | RecommendationFeedbackStatus | "none";
type RecommendationFeedbackReason =
  | "over_budget"
  | "missed_restriction"
  | "too_spicy"
  | "not_enough_food"
  | "bad_combo"
  | "item_unavailable_now";
type RecommendationReadinessFilter = "all" | "restriction-coverage" | "spice-levels";

type RecommendationAuditFilters = {
  createdFrom: string;
  createdTo: string;
  tableCode: string;
  locale: "all" | Locale;
  limit: string;
  feedbackStatus: RecommendationFeedbackFilterStatus;
  feedbackReason: "all" | RecommendationFeedbackReason;
};

type RecommendationResultFeedback = {
  id: string;
  status: RecommendationFeedbackStatus;
  reason: RecommendationFeedbackReason | null;
  updatedAt: string;
};

type RecommendationFeedbackSummary = {
  windows: Array<{
    windowDays: 7 | 30;
    since: string;
    totalFeedbackCount: number;
    usefulCount: number;
    notUsefulCount: number;
    negativeReasons: Array<{ reason: RecommendationFeedbackReason; count: number }>;
    actionSuggestions: Array<{
      reason: RecommendationFeedbackReason;
      actionCode: string;
      title: string;
      description: string;
      count: number;
      sharePercent: number;
      priority: "high" | "watch";
    }>;
  }>;
};

type BootstrapPayload = {
  categories: AdminCategory[];
  taxRates: AdminTaxRate[];
  allergens: AdminAllergen[];
  dietaryTags: AdminDietaryTag[];
  tables: AdminTable[];
};

type AdminSection =
  | "overview"
  | "menu"
  | "menu-review"
  | "recommendations"
  | "categories"
  | "tables"
  | "qrcodes"
  | "users"
  | "orders"
  | "audit";

const adminSections: AdminSection[] = [
  "overview",
  "menu",
  "menu-review",
  "recommendations",
  "categories",
  "tables",
  "qrcodes",
  "users",
  "orders",
  "audit"
];

const adminSectionLabelKeys: Record<AdminSection, OpsDictionaryKey> = {
  overview: "overview",
  menu: "menu",
  "menu-review": "menuReview",
  recommendations: "recommendations",
  categories: "categories",
  tables: "tables",
  qrcodes: "qrcodes",
  users: "users",
  orders: "orders",
  audit: "audit"
};

type NewItemForm = {
  categoryId: string;
  taxRateId: string;
  price: string;
  nameFr: string;
  nameEn: string;
  nameZh: string;
  descriptionFr: string;
  descriptionEn: string;
  descriptionZh: string;
  isRecommended: boolean;
  isSignature: boolean;
  isNew: boolean;
  isAlcohol: boolean;
  spiceLevel: number;
  allergenIds: string[];
  tagIds: string[];
};

type ReviewDraft = {
  allergenStatus: ComplianceReviewStatus;
  dietaryTagStatus: ComplianceReviewStatus;
  tvaStatus: ComplianceReviewStatus;
  notes: string;
};

type BatchReviewResult = {
  totalItems: number;
  alreadyConfirmed: number;
  confirmed: number;
  blocked: Array<{ menuItemId: string; sku: string; itemFr: string; flags: string[] }>;
};

type PilotReviewStep = "owner" | "kitchen" | "accounting" | "readiness";

const auGasconPilotSkus = [
  "SOFTS-COCA-COLA-33CL",
  "SOFTS-COCA-ZERO-33CL",
  "SOFTS-EAU-MINERALE-VITTEL-100CL",
  "SOFTS-EAU-MINERALE-VITTEL-50CL",
  "SOFTS-FANTA-25CL",
  "SOFTS-FUZETEA-SAVEUR-PECHE-25CL",
  "SOFTS-JUS-DE-FRUITS-25CL",
  "SOFTS-LIMONADE-SPRITE-CITRON-CITRON-VERT-25CL",
  "SOFTS-ORANGINA-33CL",
  "SOFTS-SCHWEPPES-TONIC-33CL"
] as const;

const auGasconPilotSkuSet = new Set<string>(auGasconPilotSkus);

const reviewFilterLabels = {
  "needs-attention": "Needs kitchen/accounting action",
  unconfirmed: "Not fully confirmed",
  confirmed: "Confirmed",
  all: "All rows"
} as const;

const pilotStepLabels: Record<PilotReviewStep, string> = {
  owner: "Owner labels",
  kitchen: "Kitchen allergens",
  accounting: "TVA and price",
  readiness: "Ready check"
};

async function readJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {})
    }
  });
  const payload = (await response.json()) as { data?: T; error?: { message: string } };
  if (!response.ok || payload.error) {
    throw new Error(payload.error?.message ?? "Request failed");
  }
  return payload.data as T;
}

async function readOptionalJson<T>(path: string, fallback: T): Promise<T> {
  try {
    return await readJson<T>(path);
  } catch (error) {
    const message = error instanceof Error ? error.message : null;
    if (isAuthenticationError(message) || isAdminAccessError(message)) throw error;
    return fallback;
  }
}

function translationName(translations: Array<{ locale: string; name: string }>, locale = "fr") {
  return localizedTranslationName(translations, locale, "Untitled");
}

function codeList(codes: string[]) {
  return codes.length > 0 ? codes.join(", ") : "none";
}

function durationLabel(minutes: number | null | undefined) {
  if (minutes === null || minutes === undefined) return "-";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours}h ${rest}m` : `${hours}h`;
}

function reviewStatusLabel(status: ComplianceReviewStatus) {
  if (status === "CONFIRMED") return "Confirmed";
  if (status === "REJECTED") return "Rejected";
  return "Still needs review";
}

function isAuthenticationError(message: string | null) {
  return message?.toLowerCase().includes("authentication") ?? false;
}

function isAdminAccessError(message: string | null) {
  const normalized = message?.toLowerCase() ?? "";
  return normalized.includes("forbidden") || normalized.includes("actor cannot access this restaurant");
}

function reviewFlagLabel(flag: string) {
  const labels: Record<string, string> = {
    "allergens to confirm": "Kitchen must confirm allergens",
    "dietary tags to confirm": "Kitchen must confirm dietary tags",
    "alcohol TVA should be checked": "Accounting must check alcohol TVA",
    "non-alcohol TVA 20% check": "Accounting must check TVA 20%",
    "alcohol tag missing": "Alcohol tag missing",
    "alcohol tag without alcohol flag": "Alcohol tag conflicts with item type",
    "vegetarian tag conflicts with meat or seafood": "Dietary tag conflict",
    "vegan tag conflicts with animal product": "Dietary tag conflict",
    "halal-friendly tag conflict": "Dietary tag conflict",
    "gluten-free-friendly tag conflict": "Dietary tag conflict",
    "ready for restaurant confirmation": "Ready for restaurant confirmation"
  };
  return labels[flag] ?? flag.replaceAll("_", " ");
}

function pilotSkuIndex(sku: string | null | undefined) {
  const index = auGasconPilotSkus.indexOf(sku as (typeof auGasconPilotSkus)[number]);
  return index === -1 ? auGasconPilotSkus.length : index;
}

const recommendationFeedbackReasonLabels: Record<RecommendationFeedbackReason, string> = {
  over_budget: "Over budget",
  missed_restriction: "Missed restriction",
  too_spicy: "Too spicy",
  not_enough_food: "Not enough food",
  bad_combo: "Bad combo",
  item_unavailable_now: "Item unavailable now"
};

const recommendationFeedbackReasonValues = Object.keys(recommendationFeedbackReasonLabels) as RecommendationFeedbackReason[];
const recommendationFeedbackFilterStatusValues: RecommendationFeedbackFilterStatus[] = ["all", "none", "useful", "not_useful"];
const recommendationReadinessTermKeys = RECOMMENDATION_READINESS_CATALOG.map((term) => term.key);

const recommendationReadinessFilterConfig = {
  all: {
    label: "All readiness filters",
    description: "Shows every supported first-version recommendation filter.",
    termKeys: null
  },
  "restriction-coverage": {
    label: "Restriction coverage",
    description: "Focuses cilantro, garlic, onion, shellfish-style, pork, seafood, and spicy restriction coverage.",
    termKeys: ["avoid-cilantro", "avoid-garlic", "avoid-onion", "avoid-shellfish", "avoid-pork", "avoid-seafood", "avoid-spicy"]
  },
  "spice-levels": {
    label: "Spice filters",
    description: "Focuses no-spicy readiness before checking item spice levels.",
    termKeys: ["avoid-spicy"]
  }
} satisfies Record<RecommendationReadinessFilter, { label: string; description: string; termKeys: string[] | null }>;

type RecommendationFeedbackActionTarget = {
  hash: "recommendation-readiness" | "recommendation-requests";
  label: string;
  readinessFilter?: RecommendationReadinessFilter;
  taggingTermKey?: string;
};

const recommendationFeedbackActionTargets: Record<string, RecommendationFeedbackActionTarget> = {
  add_lower_price_combo: { hash: "recommendation-requests", label: "View over-budget requests" },
  review_structured_tag_coverage: {
    hash: "recommendation-readiness",
    label: "Open readiness filters",
    readinessFilter: "restriction-coverage",
    taggingTermKey: "avoid-cilantro"
  },
  review_spice_levels: {
    hash: "recommendation-readiness",
    label: "Open spice filters",
    readinessFilter: "spice-levels",
    taggingTermKey: "avoid-spicy"
  },
  review_portion_fit: { hash: "recommendation-requests", label: "View portion feedback" },
  review_combo_rules: { hash: "recommendation-requests", label: "View combo feedback" },
  tighten_availability_updates: { hash: "recommendation-requests", label: "View availability feedback" }
};

function isRecommendationFeedbackReason(value: string | null): value is RecommendationFeedbackReason {
  return recommendationFeedbackReasonValues.includes(value as RecommendationFeedbackReason);
}

function isRecommendationFeedbackFilterStatus(value: string | null): value is RecommendationFeedbackFilterStatus {
  return recommendationFeedbackFilterStatusValues.includes(value as RecommendationFeedbackFilterStatus);
}

function isRecommendationReadinessFilter(value: string | null): value is RecommendationReadinessFilter {
  return value === "all" || value === "restriction-coverage" || value === "spice-levels";
}

function isRecommendationReadinessTermKey(value: string | null): value is string {
  return Boolean(value && recommendationReadinessTermKeys.includes(value));
}

function buildRecommendationFeedbackActionTarget(input: {
  restaurantSlug: string;
  actionCode: string;
  reason: RecommendationFeedbackReason;
  locale: string;
}) {
  const target = recommendationFeedbackActionTargets[input.actionCode] ?? recommendationFeedbackActionTargets.review_combo_rules;
  const params = new URLSearchParams({ restaurantSlug: input.restaurantSlug });
  const pathname =
    typeof window !== "undefined" && window.location.pathname.endsWith("/admin/recommendations")
      ? window.location.pathname
      : `/${input.locale}/admin/recommendations`;
  if (target.readinessFilter) params.set("readinessFilter", target.readinessFilter);
  if (target.taggingTermKey) params.set("taggingTermKey", target.taggingTermKey);
  if (target.hash === "recommendation-requests") {
    params.set("feedbackStatus", "not_useful");
    params.set("feedbackReason", input.reason);
  }
  return {
    href: `${pathname}?${params.toString()}#${target.hash}`,
    label: target.label
  };
}

function formatRecommendationFeedbackSummary(feedback: RecommendationResultFeedback | null, locale: string) {
  if (!feedback) return "Feedback: none";
  if (feedback.status === "useful") return `Feedback: useful · ${formatDateTime(feedback.updatedAt, locale)}`;
  return `Feedback: not useful · ${feedback.reason ? recommendationFeedbackReasonLabels[feedback.reason] : "reason missing"} · ${formatDateTime(
    feedback.updatedAt,
    locale
  )}`;
}

function roleCapabilities(role: string) {
  const capabilities: Record<string, string[]> = {
    OWNER: ["menu", "orders", "users", "settings", "reports"],
    MANAGER: ["menu", "orders", "users", "settings", "reports"],
    WAITER: ["orders", "sold-out", "table sessions"],
    KITCHEN: ["kitchen status"],
    ADMIN: ["platform admin"],
    SUPER_ADMIN: ["platform super admin"]
  };
  return capabilities[role] ?? [];
}

function auditSummary(metadata: unknown) {
  if (!metadata || typeof metadata !== "object") return null;
  const record = metadata as {
    kind?: unknown;
    changedFields?: unknown;
    before?: unknown;
    after?: unknown;
    passwordChanged?: unknown;
    confirmed?: unknown;
    alreadyConfirmed?: unknown;
    blockedCount?: unknown;
    confirmedSample?: unknown;
    blockedSample?: unknown;
  };
  if (record.kind === "menu_compliance_batch_confirm") {
    const confirmed = typeof record.confirmed === "number" ? record.confirmed : 0;
    const alreadyConfirmed = typeof record.alreadyConfirmed === "number" ? record.alreadyConfirmed : 0;
    const blockedCount = typeof record.blockedCount === "number" ? record.blockedCount : 0;
    return {
      fields: `batch review: ${confirmed} confirmed, ${alreadyConfirmed} already confirmed, ${blockedCount} blocked`,
      passwordChanged: false,
      before: "",
      after: JSON.stringify(
        {
          confirmedSample: record.confirmedSample ?? [],
          blockedSample: record.blockedSample ?? []
        },
        null,
        2
      )
    };
  }
  const fields = Array.isArray(record.changedFields) ? record.changedFields.join(", ") : "";
  return {
    fields,
    passwordChanged: record.passwordChanged === true,
    before: record.before ? JSON.stringify(record.before) : "",
    after: record.after ? JSON.stringify(record.after) : ""
  };
}

function menuReviewFlags(item: AdminMenuItem, draft?: ReviewDraft) {
  const flags: string[] = [];
  const hasAlcoholTag = item.tags.some(({ tag }) => tag.code === "alcohol");
  const hasVegetarianTag = item.tags.some(({ tag }) => tag.code === "vegetarian");
  const hasVeganTag = item.tags.some(({ tag }) => tag.code === "vegan");
  const hasHalalFriendlyTag = item.tags.some(({ tag }) => tag.code === "halal-friendly");
  const hasGlutenFreeFriendlyTag = item.tags.some(({ tag }) => tag.code === "gluten-free-friendly");
  const hasMeatOrSeafoodTag = item.tags.some(({ tag }) => ["beef", "pork", "chicken", "seafood"].includes(tag.code));
  const allergenStatus = draft?.allergenStatus ?? item.complianceReview?.allergenStatus;
  const dietaryTagStatus = draft?.dietaryTagStatus ?? item.complianceReview?.dietaryTagStatus;

  if (item.allergens.length === 0 && allergenStatus !== "CONFIRMED") flags.push("allergens to confirm");
  if (item.tags.length === 0 && dietaryTagStatus !== "CONFIRMED") flags.push("dietary tags to confirm");
  if (item.isAlcohol && item.taxRate.name !== "TVA 20%") flags.push("alcohol TVA should be checked");
  if (!item.isAlcohol && item.taxRate.name === "TVA 20%") flags.push("non-alcohol TVA 20% check");
  if (item.isAlcohol && !hasAlcoholTag) flags.push("alcohol tag missing");
  if (!item.isAlcohol && hasAlcoholTag) flags.push("alcohol tag without alcohol flag");
  if (hasVegetarianTag && hasMeatOrSeafoodTag) flags.push("vegetarian tag conflicts with meat or seafood");
  if (hasVeganTag && (hasMeatOrSeafoodTag || item.allergens.some(({ allergen }) => ["milk", "eggs"].includes(allergen.code)))) {
    flags.push("vegan tag conflicts with animal product");
  }
  if (hasHalalFriendlyTag && item.tags.some(({ tag }) => ["pork", "alcohol"].includes(tag.code))) flags.push("halal-friendly tag conflict");
  if (hasGlutenFreeFriendlyTag && item.allergens.some(({ allergen }) => allergen.code === "gluten")) {
    flags.push("gluten-free-friendly tag conflict");
  }
  flags.push(...menuChoiceReviewFlags(item.modifiers?.map(({ modifier }) => modifier)).map((flag) => flag.replaceAll("_", " ")));

  return flags.length > 0 ? flags : ["ready for restaurant confirmation"];
}

function menuReviewNeedsAttention(item: AdminMenuItem, draft?: ReviewDraft) {
  return menuReviewFlags(item, draft).some((flag) => flag !== "ready for restaurant confirmation");
}

function reviewDraftFromItem(item: AdminMenuItem): ReviewDraft {
  return {
    allergenStatus: item.complianceReview?.allergenStatus ?? "NEEDS_REVIEW",
    dietaryTagStatus: item.complianceReview?.dietaryTagStatus ?? "NEEDS_REVIEW",
    tvaStatus: item.complianceReview?.tvaStatus ?? "NEEDS_REVIEW",
    notes: item.complianceReview?.notes ?? ""
  };
}

function reviewDraftChanged(item: AdminMenuItem, draft: ReviewDraft) {
  const original = reviewDraftFromItem(item);
  return (
    draft.allergenStatus !== original.allergenStatus ||
    draft.dietaryTagStatus !== original.dietaryTagStatus ||
    draft.tvaStatus !== original.tvaStatus ||
    draft.notes !== original.notes
  );
}

function isFullyConfirmed(draft: ReviewDraft) {
  return draft.allergenStatus === "CONFIRMED" && draft.dietaryTagStatus === "CONFIRMED" && draft.tvaStatus === "CONFIRMED";
}

function allergenList(item: AdminMenuItem) {
  if (item.allergens.length === 0) return item.complianceReview?.allergenStatus === "CONFIRMED" ? "NONE CONFIRMED" : "TO CONFIRM";
  return item.allergens.map(({ allergen }) => `${allergen.code} (${allergen.nameFr})`).join(", ");
}

function dietaryTagList(item: AdminMenuItem) {
  if (item.tags.length === 0) return item.complianceReview?.dietaryTagStatus === "CONFIRMED" ? "NONE CONFIRMED" : "TO CONFIRM";
  return item.tags.map(({ tag }) => `${tag.code} (${tag.nameFr})`).join(", ");
}

function localDateBoundaryIso(value: string, endOfDay = false) {
  const date = new Date(`${value}T00:00:00`);
  if (endOfDay) date.setHours(23, 59, 59, 999);
  return date.toISOString();
}

const emptyForm: NewItemForm = {
  categoryId: "",
  taxRateId: "",
  price: "12.00",
  nameFr: "",
  nameEn: "",
  nameZh: "",
  descriptionFr: "",
  descriptionEn: "",
  descriptionZh: "",
  isRecommended: false,
  isSignature: false,
  isNew: false,
  isAlcohol: false,
  spiceLevel: 0,
  allergenIds: [],
  tagIds: []
};

export function AdminDashboard({
  restaurantSlug = "au-gascon",
  initialSection = "overview",
  locale = "fr"
}: {
  restaurantSlug?: string;
  initialSection?: AdminSection;
  locale?: string;
}) {
  const [section, setSection] = useState(initialSection);
  const [activeRestaurantSlug, setActiveRestaurantSlug] = useState(restaurantSlug);
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [items, setItems] = useState<AdminMenuItem[]>([]);
  const [qrCodes, setQRCodes] = useState<AdminQRCode[]>([]);
  const [tableSessions, setTableSessions] = useState<AdminTableSession[]>([]);
  const [publicationStatus, setPublicationStatus] = useState<AdminPublicationStatus | null>(null);
  const [recommendationReadiness, setRecommendationReadiness] = useState<RecommendationReadiness | null>(null);
  const [recommendationTagging, setRecommendationTagging] = useState<RecommendationTagging | null>(null);
  const [recommendationRequests, setRecommendationRequests] = useState<RecommendationAuditRequest[]>([]);
  const [recommendationFeedbackSummary, setRecommendationFeedbackSummary] = useState<RecommendationFeedbackSummary | null>(null);
  const [recommendationAuditRetentionPolicy, setRecommendationAuditRetentionPolicy] = useState<RecommendationAuditRetentionPolicy | null>(null);
  const [readinessFilter, setReadinessFilter] = useState<RecommendationReadinessFilter>("all");
  const [recommendationAuditFilters, setRecommendationAuditFilters] = useState<RecommendationAuditFilters>({
    createdFrom: "",
    createdTo: "",
    tableCode: "",
    locale: "all",
    limit: "10",
    feedbackStatus: "all",
    feedbackReason: "all"
  });
  const [selectedTaggingTermKey, setSelectedTaggingTermKey] = useState("avoid-cilantro");
  const [selectedTaggingMenuItemIds, setSelectedTaggingMenuItemIds] = useState<string[]>([]);
  const [taggingBusy, setTaggingBusy] = useState(false);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [reports, setReports] = useState<Reports | null>(null);
  const [form, setForm] = useState<NewItemForm>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [categoryForm, setCategoryForm] = useState({ fr: "", en: "", zh: "", sortOrder: 50 });
  const [tableForm, setTableForm] = useState({ code: "", label: "", zone: "", seats: 2 });
  const [reviewFilter, setReviewFilter] = useState<"all" | "needs-attention" | "unconfirmed" | "confirmed">("needs-attention");
  const [focusedReviewItemIds, setFocusedReviewItemIds] = useState<string[]>([]);
  const [reviewReturnTo, setReviewReturnTo] = useState<string | null>(null);
  const [lastTaggingReviewItemIds, setLastTaggingReviewItemIds] = useState<string[]>([]);
  const [reviewDrafts, setReviewDrafts] = useState<Record<string, ReviewDraft>>({});
  const [batchReviewing, setBatchReviewing] = useState(false);
  const [pilotStep, setPilotStep] = useState<PilotReviewStep>("owner");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [orderSearch, setOrderSearch] = useState("");

  useEffect(() => {
    const searchParams = typeof window === "undefined" ? null : new URLSearchParams(window.location.search);
    const queryRestaurantSlug = searchParams?.get("restaurantSlug")?.trim() || null;
    const queryFocusItemId = searchParams?.get("focusItemId")?.trim() || null;
    const queryFocusItemIds = searchParams?.get("focusItemIds")?.trim() || null;
    const queryReturnTo = searchParams?.get("returnTo")?.trim() || null;
    const queryReadinessFilter = searchParams?.get("readinessFilter")?.trim() || null;
    const queryTaggingTermKey = searchParams?.get("taggingTermKey")?.trim() || null;
    const queryFeedbackStatus = searchParams?.get("feedbackStatus")?.trim() || null;
    const queryFeedbackReason = searchParams?.get("feedbackReason")?.trim() || null;
    const focusedIds = parseFocusedReviewItemIds({ focusItemId: queryFocusItemId, focusItemIds: queryFocusItemIds });
    setActiveRestaurantSlug(queryRestaurantSlug ?? restaurantSlug);
    setFocusedReviewItemIds(focusedIds);
    setReviewReturnTo(queryReturnTo?.startsWith(`/${locale}/admin/`) || queryReturnTo?.startsWith("/fr/admin/") ? queryReturnTo : null);
    if (isRecommendationReadinessFilter(queryReadinessFilter)) setReadinessFilter(queryReadinessFilter);
    if (isRecommendationReadinessTermKey(queryTaggingTermKey)) setSelectedTaggingTermKey(queryTaggingTermKey);
    if (isRecommendationFeedbackFilterStatus(queryFeedbackStatus) || isRecommendationFeedbackReason(queryFeedbackReason)) {
      setRecommendationAuditFilters((current) => ({
        ...current,
        feedbackStatus: isRecommendationFeedbackFilterStatus(queryFeedbackStatus) ? queryFeedbackStatus : current.feedbackStatus,
        feedbackReason: isRecommendationFeedbackReason(queryFeedbackReason) ? queryFeedbackReason : current.feedbackReason
      }));
    }
  }, [locale, restaurantSlug]);

  const query = `restaurantSlug=${encodeURIComponent(activeRestaurantSlug)}`;
  const reviewExportQuery = `restaurantSlug=${encodeURIComponent(activeRestaurantSlug)}&filter=${encodeURIComponent(reviewFilter)}`;
  const recommendationRequestQuery = useMemo(() => {
    const params = new URLSearchParams({
      restaurantSlug: activeRestaurantSlug,
      limit: recommendationAuditFilters.limit
    });
    if (recommendationAuditFilters.createdFrom) params.set("createdFrom", localDateBoundaryIso(recommendationAuditFilters.createdFrom));
    if (recommendationAuditFilters.createdTo) params.set("createdTo", localDateBoundaryIso(recommendationAuditFilters.createdTo, true));
    if (recommendationAuditFilters.tableCode) params.set("tableCode", recommendationAuditFilters.tableCode);
    if (recommendationAuditFilters.locale !== "all") params.set("locale", recommendationAuditFilters.locale);
    if (recommendationAuditFilters.feedbackStatus !== "all") params.set("feedbackStatus", recommendationAuditFilters.feedbackStatus);
    if (recommendationAuditFilters.feedbackReason !== "all") params.set("feedbackReason", recommendationAuditFilters.feedbackReason);
    return params.toString();
  }, [activeRestaurantSlug, recommendationAuditFilters]);

  const load = useCallback(async () => {
    const [
      bootstrapData,
      itemData,
      qrData,
      tableSessionData,
      userData,
      orderData,
      reportData,
      auditData,
      publicationData,
      recommendationData,
      taggingData,
      feedbackSummaryData,
      recommendationRequestData
    ] = await Promise.all([
      readJson<BootstrapPayload>(`/api/admin/bootstrap?${query}`),
      readJson<{ items: AdminMenuItem[] }>(`/api/admin/menu-items?${query}`),
      readJson<{ qrCodes: AdminQRCode[] }>(`/api/admin/qrcodes?${query}`),
      readJson<{ sessions: AdminTableSession[] }>(`/api/admin/table-sessions?${query}`),
      readJson<{ users: AdminUser[] }>(`/api/admin/users?${query}`),
      readOptionalJson<{ orders: AdminOrder[] }>(`/api/admin/orders?${query}`, { orders: [] }),
      readOptionalJson<Reports>(`/api/admin/reports/basic?${query}`, {
        orders: 0,
        menuItems: 0,
        openSessions: 0
      }),
      readOptionalJson<{ logs: AdminAuditLog[] }>(`/api/admin/audit-logs?${query}`, { logs: [] }),
      readOptionalJson<{ status: AdminPublicationStatus | null }>(`/api/admin/menu-review/publications?${query}`, { status: null }),
      readOptionalJson<{ readiness: RecommendationReadiness | null }>(`/api/admin/recommendation-readiness?${query}`, { readiness: null }),
      readOptionalJson<{ tagging: RecommendationTagging | null }>(
        `/api/admin/recommendation-tagging?${query}&termKey=${encodeURIComponent(selectedTaggingTermKey)}`,
        { tagging: null }
      ),
      readOptionalJson<{ summary: RecommendationFeedbackSummary | null }>(`/api/admin/recommendation-feedback-summary?${query}`, { summary: null }),
      readOptionalJson<{ requests: RecommendationAuditRequest[]; retentionPolicy: RecommendationAuditRetentionPolicy | null }>(
        `/api/admin/recommendation-requests?${recommendationRequestQuery}`,
        { requests: [], retentionPolicy: null }
      )
    ]);
    setBootstrap(bootstrapData);
    setItems(itemData.items);
    setQRCodes(qrData.qrCodes);
    setTableSessions(tableSessionData.sessions);
    setPublicationStatus(publicationData.status);
    setRecommendationReadiness(recommendationData.readiness);
    setRecommendationTagging(taggingData.tagging);
    setRecommendationFeedbackSummary(feedbackSummaryData.summary);
    setRecommendationRequests(recommendationRequestData.requests);
    setRecommendationAuditRetentionPolicy(recommendationRequestData.retentionPolicy);
    setSelectedTaggingMenuItemIds(
      taggingData.tagging?.candidates.filter((candidate) => !candidate.alreadyComplete).map((candidate) => candidate.menuItemId) ?? []
    );
    setUsers(userData.users);
    setOrders(orderData.orders);
    setAuditLogs(auditData.logs);
    setReports(reportData);
    setReviewDrafts((current) => {
      const next: Record<string, ReviewDraft> = {};
      for (const item of itemData.items) {
        next[item.id] = current[item.id] ?? reviewDraftFromItem(item);
      }
      return next;
    });
    setForm((current) => ({
      ...current,
      categoryId: current.categoryId || bootstrapData.categories[0]?.id || "",
      taxRateId: current.taxRateId || bootstrapData.taxRates[0]?.id || ""
    }));
  }, [query, recommendationRequestQuery, selectedTaggingTermKey]);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        setLoading(true);
        await load();
        if (!cancelled) setError(null);
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Could not load admin data");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    run();
    return () => {
      cancelled = true;
    };
  }, [load]);

  const sortedItems = useMemo(
    () =>
      [...items].sort((left, right) =>
        translationName(left.translations, locale).localeCompare(translationName(right.translations, locale))
      ),
    [items, locale]
  );

  const reviewSummary = useMemo(
    () => ({
      total: items.length,
      needsAttention: items.filter((item) => menuReviewNeedsAttention(item)).length,
      confirmed: items.filter((item) => item.complianceReview && isFullyConfirmed(reviewDraftFromItem(item))).length,
      missingAllergens: items.filter((item) => item.allergens.length === 0).length,
      missingDietaryTags: items.filter((item) => item.tags.length === 0).length,
      tva10: items.filter((item) => item.taxRate.name === "TVA 10%").length,
      tva20: items.filter((item) => item.taxRate.name === "TVA 20%").length,
      alcoholTaxMismatch: items.filter((item) => item.isAlcohol && item.taxRate.name !== "TVA 20%").length
    }),
    [items]
  );

  const filteredReviewItems = useMemo(
    () => {
      if (focusedReviewItemIds.length > 0) return sortedItems.filter((item) => focusedReviewItemIds.includes(item.id));
      return sortedItems.filter((item) => {
        const draft = reviewDrafts[item.id] ?? reviewDraftFromItem(item);
        if (reviewFilter === "needs-attention") return menuReviewNeedsAttention(item);
        if (reviewFilter === "unconfirmed") return !isFullyConfirmed(draft);
        if (reviewFilter === "confirmed") return isFullyConfirmed(draft);
        return true;
      });
    },
    [focusedReviewItemIds, reviewDrafts, reviewFilter, sortedItems]
  );
  const reviewQueueSummary = useMemo(
    () => {
      const visibleBlocked = filteredReviewItems.filter((item) => {
        const draft = reviewDrafts[item.id] ?? reviewDraftFromItem(item);
        return menuReviewNeedsAttention(item, draft);
      }).length;
      const unsavedDrafts = sortedItems.filter((item) => reviewDraftChanged(item, reviewDrafts[item.id] ?? reviewDraftFromItem(item))).length;
      return {
        visible: filteredReviewItems.length,
        visibleBlocked,
        visibleReady: filteredReviewItems.length - visibleBlocked,
        unsavedDrafts
      };
    },
    [filteredReviewItems, reviewDrafts, sortedItems]
  );
  const pilotReviewItems = useMemo(
    () =>
      sortedItems
        .filter((item) => item.sku && auGasconPilotSkuSet.has(item.sku))
        .sort((left, right) => pilotSkuIndex(left.sku) - pilotSkuIndex(right.sku)),
    [sortedItems]
  );
  const pilotReadiness = useMemo(() => {
    return pilotReviewItems.map((item) => {
      const draft = reviewDrafts[item.id] ?? reviewDraftFromItem(item);
      const flags = menuReviewFlags(item, draft).filter((flag) => flag !== "ready for restaurant confirmation");
      const messages = [
        draft.allergenStatus !== "CONFIRMED" ? "Kitchen allergen status is not confirmed" : "",
        draft.dietaryTagStatus !== "CONFIRMED" ? "Kitchen dietary status is not confirmed" : "",
        draft.tvaStatus !== "CONFIRMED" ? "Accounting TVA status is not confirmed" : "",
        ...flags.map(reviewFlagLabel),
        draft.notes.trim().length === 0 ? "Source notes are missing" : ""
      ].filter(Boolean);
      return { item, draft, messages, ready: messages.length === 0 };
    });
  }, [pilotReviewItems, reviewDrafts]);
  const pilotReadyCount = pilotReadiness.filter((row) => row.ready).length;

  const taggingSelectableIds = useMemo(
    () => recommendationTagging?.candidates.filter((candidate) => !candidate.alreadyComplete).map((candidate) => candidate.menuItemId) ?? [],
    [recommendationTagging?.candidates]
  );
  const filteredRecommendationReadinessTerms = useMemo(() => {
    if (!recommendationReadiness) return [];
    const termKeys = recommendationReadinessFilterConfig[readinessFilter].termKeys;
    if (!termKeys) return recommendationReadiness.terms;
    const termKeySet = new Set(termKeys);
    return recommendationReadiness.terms.filter((term) => termKeySet.has(term.key));
  }, [recommendationReadiness, readinessFilter]);
  const visibleReadinessMissingTerms = filteredRecommendationReadinessTerms.filter((term) => !term.ready).length;
  const lastTaggingReviewHref = useMemo(() => {
    const returnTo = `/${locale}/admin/recommendations?restaurantSlug=${encodeURIComponent(activeRestaurantSlug)}`;
    return buildFocusedReviewHref({ restaurantSlug: activeRestaurantSlug, menuItemIds: lastTaggingReviewItemIds, returnTo });
  }, [activeRestaurantSlug, lastTaggingReviewItemIds, locale]);
  const latestTaggingAuditSummary = useMemo(
    () => latestRecommendationTaggingAuditSummary(auditLogs, items),
    [auditLogs, items]
  );
  const latestTaggingAuditReviewHref = useMemo(
    () =>
      latestTaggingAuditSummary
        ? buildFocusedReviewHref({
            restaurantSlug: activeRestaurantSlug,
            menuItemIds: latestTaggingAuditSummary.affectedMenuItemIds,
            returnTo: `/${locale}/admin/menu-review?restaurantSlug=${encodeURIComponent(activeRestaurantSlug)}`
          })
        : null,
    [activeRestaurantSlug, latestTaggingAuditSummary, locale]
  );
  const reviewReturnLabel = useMemo(() => {
    if (!reviewReturnTo) return "Back to source";
    if (reviewReturnTo.includes("/admin/menu-review/publish-gate")) return "Back to publish gate";
    if (reviewReturnTo.includes("/admin/recommendations")) return "Back to recommendations";
    if (reviewReturnTo.includes("/admin/menu-review")) return "Back to menu review";
    return "Back to source";
  }, [reviewReturnTo]);

  async function toggleSoldOut(item: AdminMenuItem) {
    try {
      await readJson(`/api/admin/menu-items/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isSoldOut: !item.isSoldOut })
      });
      await load();
      setMessage(`${translationName(item.translations, locale)} availability updated.`);
      setError(null);
    } catch (mutationError) {
      setError(mutationError instanceof Error ? mutationError.message : "Could not update item");
    }
  }

  function toggleArrayValue(values: string[], value: string) {
    return values.includes(value) ? values.filter((candidate) => candidate !== value) : [...values, value];
  }

  function toggleTaggingMenuItem(menuItemId: string) {
    setSelectedTaggingMenuItemIds((current) => toggleArrayValue(current, menuItemId));
  }

  function selectAllTaggingCandidates() {
    setSelectedTaggingMenuItemIds(taggingSelectableIds);
  }

  async function saveRecommendationFeedback(resultId: string, feedback: { status: RecommendationFeedbackStatus; reason?: RecommendationFeedbackReason }) {
    try {
      await readJson(`/api/admin/recommendation-results/${resultId}/feedback`, {
        method: "PATCH",
        body: JSON.stringify(feedback)
      });
      await load();
      setMessage("Recommendation feedback saved.");
      setError(null);
    } catch (feedbackError) {
      setError(feedbackError instanceof Error ? feedbackError.message : "Could not save recommendation feedback");
    }
  }

  function updateReviewDraft(itemId: string, patch: Partial<ReviewDraft>) {
    setReviewDrafts((current) => ({
      ...current,
      [itemId]: {
        ...(current[itemId] ?? { allergenStatus: "NEEDS_REVIEW", dietaryTagStatus: "NEEDS_REVIEW", tvaStatus: "NEEDS_REVIEW", notes: "" }),
        ...patch
      }
    }));
  }

  async function saveComplianceReview(item: AdminMenuItem) {
    const draft = reviewDrafts[item.id] ?? reviewDraftFromItem(item);
    if (menuReviewNeedsAttention(item, draft) && isFullyConfirmed(draft)) {
      setError("Resolve review flags before marking allergens, dietary tags, and TVA fully confirmed.");
      return;
    }

    try {
      await readJson(`/api/admin/menu-items/${item.id}/compliance-review`, {
        method: "PATCH",
        body: JSON.stringify(draft)
      });
      await load();
      setMessage(`Review saved for ${translationName(item.translations, locale)}.`);
      setError(null);
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : "Could not save compliance review");
    }
  }

  async function batchConfirmSafeReviewRows() {
    try {
      setBatchReviewing(true);
      const response = await readJson<{ result: BatchReviewResult }>(`/api/admin/menu-review/batch-confirm?${query}`, {
        method: "POST",
        body: JSON.stringify({
          notes: "Batch confirmed after restaurant checklist review. Rows with structured conflicts were left blocked."
        })
      });
      await load();
      const blockedPreview = response.result.blocked.slice(0, 3).map((item) => item.itemFr).join(", ");
      setMessage(
        `Batch confirmed ${response.result.confirmed} safe row(s). ${response.result.alreadyConfirmed} already confirmed. ${response.result.blocked.length} row(s) still blocked${blockedPreview ? `: ${blockedPreview}` : ""}.`
      );
      setError(null);
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : "Could not batch confirm review rows");
    } finally {
      setBatchReviewing(false);
    }
  }

  async function completeRecommendationReadiness() {
    try {
      const focusedTermKeys = readinessFilter === "all" ? [] : filteredRecommendationReadinessTerms.map((term) => term.key);
      const response = await readJson<{
        created: { dietaryTags: AdminDietaryTag[]; allergens: AdminAllergen[] };
        readiness: RecommendationReadiness;
      }>(`/api/admin/recommendation-readiness?${query}`, {
        method: "POST",
        body: JSON.stringify(focusedTermKeys.length ? { termKeys: focusedTermKeys } : {})
      });
      await load();
      const createdCount = response.created.dietaryTags.length + response.created.allergens.length;
      setMessage(`Recommendation readiness updated. ${createdCount} structured term(s) created.`);
      setError(null);
    } catch (readinessError) {
      setError(readinessError instanceof Error ? readinessError.message : "Could not update recommendation readiness");
    }
  }

  async function applyRecommendationTagging() {
    if (!recommendationTagging || selectedTaggingMenuItemIds.length === 0) return;
    try {
      setTaggingBusy(true);
      const response = await readJson<{
        result: {
          menuItemIds: string[];
          appliedDietaryTagCodes: string[];
          appliedAllergenCodes: string[];
          createdMenuItemTagLinks: number;
          createdMenuItemAllergenLinks: number;
          reviewResetItemIds: string[];
          reviewResetFields: string[];
        };
      }>(`/api/admin/recommendation-tagging?${query}`, {
        method: "POST",
        body: JSON.stringify({
          termKey: recommendationTagging.term.key,
          menuItemIds: selectedTaggingMenuItemIds
        })
      });
      await load();
      setLastTaggingReviewItemIds(response.result.reviewResetItemIds);
      const linkCount = response.result.createdMenuItemTagLinks + response.result.createdMenuItemAllergenLinks;
      setMessage(
        `Applied ${recommendationTagging.term.labelEn} to ${response.result.menuItemIds.length} item(s). ${linkCount} new link(s). ${response.result.reviewResetItemIds.length} item(s) need restaurant review.`
      );
      setError(null);
    } catch (taggingError) {
      setError(taggingError instanceof Error ? taggingError.message : "Could not apply recommendation tags");
    } finally {
      setTaggingBusy(false);
    }
  }

  async function createItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const payload = {
        categoryId: form.categoryId,
        taxRateId: form.taxRateId,
        basePriceCents: parseMoneyToCents(form.price),
        isRecommended: form.isRecommended,
        isSignature: form.isSignature,
        isNew: form.isNew,
        isAlcohol: form.isAlcohol,
        spiceLevel: form.spiceLevel,
        allergenIds: form.allergenIds,
        tagIds: form.tagIds,
        translations: [
          { locale: "fr", name: form.nameFr, description: form.descriptionFr || form.nameFr },
          { locale: "en", name: form.nameEn || form.nameFr, description: form.descriptionEn || form.descriptionFr || form.nameFr },
          { locale: "zh", name: form.nameZh || form.nameFr, description: form.descriptionZh || form.descriptionFr || form.nameFr }
        ]
      };
      await readJson(`/api/admin/menu-items?${query}`, {
        method: "POST",
        body: JSON.stringify(payload)
      });
      setForm({
        ...emptyForm,
        categoryId: form.categoryId,
        taxRateId: form.taxRateId
      });
      await load();
      setMessage("Menu item created.");
      setError(null);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create menu item");
    }
  }

  async function toggleUserActive(user: AdminUser) {
    try {
      await readJson(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !user.isActive })
      });
      await load();
      setMessage(`${user.name} ${user.isActive ? "disabled" : "enabled"}.`);
      setError(null);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update user");
    }
  }

  async function createCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await readJson(`/api/admin/categories?${query}`, {
        method: "POST",
        body: JSON.stringify({
          sortOrder: categoryForm.sortOrder,
          translations: [
            { locale: "fr", name: categoryForm.fr },
            { locale: "en", name: categoryForm.en || categoryForm.fr },
            { locale: "zh", name: categoryForm.zh || categoryForm.fr }
          ]
        })
      });
      setCategoryForm({ fr: "", en: "", zh: "", sortOrder: 50 });
      await load();
      setMessage("Category created.");
      setError(null);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create category");
    }
  }

  async function renameCategory(category: AdminCategory) {
    const nextName = window.prompt("New French category name", translationName(category.translations, locale));
    if (!nextName) return;
    try {
      await readJson(`/api/admin/categories/${category.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          sortOrder: category.sortOrder,
          translations: [
            { locale: "fr", name: nextName },
            { locale: "en", name: nextName },
            { locale: "zh", name: nextName }
          ]
        })
      });
      await load();
      setMessage("Category renamed.");
      setError(null);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update category");
    }
  }

  async function updateCategory(event: FormEvent<HTMLFormElement>, category: AdminCategory) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    try {
      await readJson(`/api/admin/categories/${category.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          sortOrder: Number(formData.get("sortOrder") ?? category.sortOrder),
          translations: [
            { locale: "fr", name: String(formData.get("nameFr") || translationName(category.translations, locale)) },
            { locale: "en", name: String(formData.get("nameEn") || translationName(category.translations, locale)) },
            { locale: "zh", name: String(formData.get("nameZh") || translationName(category.translations, locale)) }
          ]
        })
      });
      await load();
      setMessage("Category updated.");
      setError(null);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update category");
    }
  }

  async function createTable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await readJson(`/api/admin/tables?${query}`, {
        method: "POST",
        body: JSON.stringify({
          code: tableForm.code,
          label: tableForm.label,
          zone: tableForm.zone || undefined,
          seats: tableForm.seats
        })
      });
      setTableForm({ code: "", label: "", zone: "", seats: 2 });
      await load();
      setMessage("Table created.");
      setError(null);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create table");
    }
  }

  async function toggleTableActive(table: AdminTable) {
    try {
      await readJson(`/api/admin/tables/${table.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !table.isActive })
      });
      await load();
      setMessage(`${table.label} ${table.isActive ? "disabled" : "enabled"}.`);
      setError(null);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update table");
    }
  }

  async function updateTable(event: FormEvent<HTMLFormElement>, table: AdminTable) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    try {
      await readJson(`/api/admin/tables/${table.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          code: String(formData.get("code") || table.code),
          label: String(formData.get("label") || table.label),
          zone: String(formData.get("zone") || ""),
          seats: Number(formData.get("seats") || table.seats || 1),
          isActive: formData.get("isActive") === "on"
        })
      });
      await load();
      setMessage("Table updated.");
      setError(null);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update table");
    }
  }

  async function closeAdminTableSession(session: AdminTableSession) {
    const reason = window.prompt(`Reason for closing ${session.table.label}`);
    if (!reason) return;
    let allowActiveOrders = false;
    if (
      session.activeOrderCount > 0 &&
      !window.confirm(`${session.table.label} still has ${session.activeOrderCount} active order(s). Close the table session anyway?`)
    ) {
      return;
    }
    if (session.activeOrderCount > 0) allowActiveOrders = true;
    try {
      await readJson(`/api/admin/table-sessions?${query}`, {
        method: "POST",
        body: JSON.stringify({ sessionId: session.id, reason, allowActiveOrders })
      });
      await load();
      setMessage(`Closed table session for ${session.table.label}.`);
      setError(null);
    } catch (closeError) {
      setError(closeError instanceof Error ? closeError.message : "Could not close table session");
    }
  }

  async function updateUser(event: FormEvent<HTMLFormElement>, user: AdminUser) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const newPassword = String(formData.get("newPassword") || "");
    try {
      await readJson(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: String(formData.get("name") || user.name),
          role: String(formData.get("role") || user.role),
          isActive: formData.get("isActive") === "on",
          ...(newPassword ? { newPassword } : {})
        })
      });
      event.currentTarget.reset();
      await load();
      setMessage("User updated.");
      setError(null);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update user");
    }
  }

  const isAccessError = isAdminAccessError(error);
  const shouldShowLogin = isAuthenticationError(error) || isAccessError;
  const displayedError = isAccessError ? opsT(locale, "adminRoleRequired") : error;
  const visibleAdminOrders = useMemo(() => {
    const normalizedQuery = orderSearch.trim().toLowerCase();
    return orders.filter((order) => {
      const statusMatches = orderStatusFilter === "all" || order.status === orderStatusFilter;
      const queryMatches =
        !normalizedQuery ||
        `${order.orderCode} ${order.tableCode} ${order.tableLabel} ${order.items.map((item) => item.name).join(" ")}`
          .toLowerCase()
          .includes(normalizedQuery);
      return statusMatches && queryMatches;
    });
  }, [orderSearch, orderStatusFilter, orders]);
  const visibleAdminOrderTotalCents = visibleAdminOrders.reduce((sum, order) => sum + order.grandTotalCents, 0);

  return (
    <main className="ops-page">
      <header className="ops-header">
        <div>
          <p className="eyebrow">{opsT(locale, "adminMvp")}</p>
          <h1>{opsT(locale, "restaurantOperations")}</h1>
          <p className="muted">
            {opsT(locale, "adminDescriptionPrefix")} <strong>{activeRestaurantSlug}</strong>. {opsT(locale, "adminDescriptionSuffix")}
          </p>
        </div>
        <div className="ops-header-actions">
          <OpsLanguageSwitcher locale={locale} />
          <LogoutButton locale={locale} />
        </div>
        <nav className="ops-tabs" aria-label={opsT(locale, "adminSections")}>
          {adminSections.map((tab) => (
            <button
              className={section === tab ? "pill pill-active" : "pill"}
              key={tab}
              type="button"
              onClick={() => setSection(tab)}
            >
              {opsT(locale, adminSectionLabelKeys[tab])}
            </button>
          ))}
        </nav>
      </header>

      {loading ? <p className="muted">{opsT(locale, "loadingAdminData")}</p> : null}
      {error ? <p className="danger-text">{displayedError}</p> : null}
      {shouldShowLogin ? (
        <LoginForm
          defaultEmail={activeRestaurantSlug === "au-gascon" ? "au-owner@example.invalid" : "owner@example.invalid"}
          locale={locale}
          redirectTo={`/${locale}/admin?restaurantSlug=${encodeURIComponent(activeRestaurantSlug)}`}
          title={opsT(locale, "adminLogin")}
        />
      ) : null}
      {message ? <p className="notice">{message}</p> : null}

      {section === "overview" ? (
        <section className="ops-grid">
          <article className="ops-card">
            <h2>{opsT(locale, "orders")}</h2>
            <strong>{reports?.orders ?? 0}</strong>
            <p className="muted">{opsT(locale, "recordedOrdersNotice")}</p>
          </article>
          <article className={(reports?.attentionOrders ?? 0) > 0 ? "ops-card ops-card-attention" : "ops-card"}>
            <h2>{opsT(locale, "operationsAttention")}</h2>
            <strong>{reports?.attentionOrders ?? 0}</strong>
            <p className="muted">
              {opsT(locale, "active")}: {reports?.activeOrders ?? 0} · {opsT(locale, "submittedLower")} {reports?.submittedOrders ?? 0} ·{" "}
              {opsT(locale, "kitchenLower")} {(reports?.acceptedOrders ?? 0) + (reports?.preparingOrders ?? 0)} ·{" "}
              {opsT(locale, "readyLower")} {reports?.readyOrders ?? 0}
            </p>
          </article>
          <article className="ops-card">
            <h2>{opsT(locale, "menuItems")}</h2>
            <strong>{reports?.menuItems ?? items.length}</strong>
            <p className="muted">{opsT(locale, "menuItemsNotice")}</p>
          </article>
          <article className={(reports?.longSessions ?? 0) > 0 ? "ops-card ops-card-attention" : "ops-card"}>
            <h2>{opsT(locale, "openSessions")}</h2>
            <strong>{reports?.openSessions ?? 0}</strong>
            <p className="muted">
              {opsT(locale, "longOpenSessions")}: {reports?.longSessions ?? 0}. {opsT(locale, "openSessionsNotice")}
            </p>
          </article>
          <article className={publicationStatus?.drift?.status === "current_locked" ? "ops-card" : "ops-card ops-card-attention"}>
            <h2>{opsT(locale, "publication")}</h2>
            <strong>{publicationStatus?.drift?.status === "current_locked" ? opsT(locale, "locked") : opsT(locale, "blocked")}</strong>
            <p className="muted">
              {publicationStatus?.drift?.status === "current_locked"
                ? `${opsT(locale, "qrPrintCanUseLockedMenu")} v${publicationStatus.drift.lockedVersion}.`
                : (publicationStatus?.drift?.message ?? opsT(locale, "noLockedMenuPublication"))}
            </p>
          </article>
          <article className="ops-card">
            <h2>{opsT(locale, "serviceTiming")}</h2>
            <strong>{reports?.avgAcceptMinutes ?? "-"}</strong>
            <p className="muted">
              {opsT(locale, "averageAcceptMinutes")}. {opsT(locale, "averageServedMinutes")}: {reports?.avgServeMinutes ?? "-"}.{" "}
              {opsT(locale, "latestLocalRecords")}
            </p>
          </article>
        </section>
      ) : null}

      {section === "recommendations" ? (
        <>
          <section className="ops-card" data-testid="recommendation-readiness" id="recommendation-readiness">
            <div className="section-heading-row">
              <div>
                <h2>Recommendation readiness</h2>
                <p className="muted">
                  Structured filters for real guest restrictions. Missing rows can be created as selectable menu tags or allergens.
                </p>
              </div>
              <div className="inline-actions">
                <label className="inline-select-label">
                  Readiness view
                  <select value={readinessFilter} onChange={(event) => setReadinessFilter(event.target.value as RecommendationReadinessFilter)}>
                    {Object.entries(recommendationReadinessFilterConfig).map(([value, config]) => (
                      <option key={value} value={value}>
                        {config.label}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="primary-button"
                  type="button"
                  disabled={!recommendationReadiness || visibleReadinessMissingTerms === 0}
                  onClick={completeRecommendationReadiness}
                >
                  Create missing terms
                </button>
              </div>
            </div>
            <p className={recommendationReadiness?.ready ? "notice" : "muted"} data-testid="recommendation-readiness-summary">
              {recommendationReadiness
                ? `${recommendationReadiness.readyTerms}/${recommendationReadiness.totalTerms} filter groups ready. ${recommendationReadiness.missingTerms} still missing.`
                : "Checking recommendation readiness..."}
            </p>
            <p className="muted" data-testid="recommendation-readiness-filter-summary">
              {recommendationReadiness
                ? `${recommendationReadinessFilterConfig[readinessFilter].label}: showing ${filteredRecommendationReadinessTerms.length} of ${
                    recommendationReadiness.totalTerms
                  } group(s), ${visibleReadinessMissingTerms} missing. ${recommendationReadinessFilterConfig[readinessFilter].description}`
                : "Checking filtered readiness view..."}
            </p>
            <div className="ops-list">
              {filteredRecommendationReadinessTerms.map((term) => (
                <div className="ops-row" data-testid={`recommendation-readiness-${term.key}`} key={term.key}>
                  <div>
                    <strong>
                      {term.labelEn} · {term.ready ? "ready" : "missing"}
                    </strong>
                    <p className="muted">{term.descriptionEn}</p>
                    <p className="muted">
                      Field: {term.field} · Required: {codeList(term.requiredCodes)} · Existing: {codeList(term.existingCodes)}
                    </p>
                    {term.missingCodes.length > 0 ? <p className="danger-text">Missing: {codeList(term.missingCodes)}</p> : null}
                    <p className="muted">Examples: {term.matchingExamples.join(", ")}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="ops-card" data-testid="recommendation-tagging">
            <div className="section-heading-row">
              <div>
                <h2>Bulk tag recommendation filters</h2>
                <p className="muted">Candidate rows are found from menu names and descriptions. Staff still choose which dishes to update.</p>
              </div>
              <div className="inline-actions">
                <button className="secondary-button" type="button" onClick={selectAllTaggingCandidates}>
                  Select candidates
                </button>
                <button className="secondary-button" type="button" onClick={() => setSelectedTaggingMenuItemIds([])}>
                  Clear
                </button>
                <button
                  className="primary-button"
                  type="button"
                  disabled={
                    taggingBusy ||
                    selectedTaggingMenuItemIds.length === 0 ||
                    Boolean(recommendationTagging?.term.missingStructuredCodes.length)
                  }
                  onClick={applyRecommendationTagging}
                >
                  Apply to selected
                </button>
              </div>
            </div>
            <label>
              Restriction filter
              <select
                value={selectedTaggingTermKey}
                onChange={(event) => {
                  setSelectedTaggingTermKey(event.target.value);
                  setLastTaggingReviewItemIds([]);
                }}
              >
                {recommendationReadiness?.terms.map((term) => (
                  <option key={term.key} value={term.key}>
                    {term.labelEn}
                  </option>
                ))}
              </select>
            </label>
            {recommendationTagging?.term.missingStructuredCodes.length ? (
              <p className="danger-text">Create missing readiness terms first: {codeList(recommendationTagging.term.missingStructuredCodes)}</p>
            ) : null}
            <p className="muted" data-testid="recommendation-tagging-summary">
              {recommendationTagging
                ? `${recommendationTagging.candidates.length} candidate item(s). ${selectedTaggingMenuItemIds.length} selected. Required code(s): ${codeList(
                    recommendationTagging.term.requiredCodes
                  )}.`
                : "Checking tagging candidates..."}
            </p>
            {lastTaggingReviewHref ? (
              <p className="notice" data-testid="recommendation-tagging-review-link">
                {lastTaggingReviewItemIds.length} item(s) need restaurant confirmation after tagging.{" "}
                <a className="secondary-button" href={lastTaggingReviewHref}>
                  Review affected items
                </a>
              </p>
            ) : null}
            <div className="ops-list">
              {recommendationTagging?.candidates.length === 0 ? <p className="muted">No matching menu text found for this filter.</p> : null}
              {recommendationTagging?.candidates.map((candidate) => (
                <div className="ops-row" data-testid={`recommendation-tagging-item-${candidate.menuItemId}`} key={candidate.menuItemId}>
                  <label>
                    <input
                      checked={selectedTaggingMenuItemIds.includes(candidate.menuItemId)}
                      disabled={candidate.alreadyComplete}
                      type="checkbox"
                      onChange={() => toggleTaggingMenuItem(candidate.menuItemId)}
                    />
                    Select
                  </label>
                  <div>
                    <strong>
                      {candidate.nameFr} · {candidate.alreadyComplete ? "complete" : "needs tag"}
                    </strong>
                    <p className="muted">
                      {candidate.categoryNameFr} · {formatCurrency(candidate.priceCents, candidate.currency, locale)} ·{" "}
                      {candidate.isSoldOut ? "sold out" : "available"}
                    </p>
                    {candidate.descriptionFr ? <p className="muted">{candidate.descriptionFr}</p> : null}
                    <p className="muted">Matched: {codeList(candidate.matchedTerms)}</p>
                    <p className="muted">Existing: {codeList(candidate.existingCodes)} · Missing: {codeList(candidate.missingCodes)}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="ops-card" data-testid="recommendation-feedback-summary">
            <div className="section-heading-row">
              <div>
                <h2>Recommendation feedback summary</h2>
                <p className="muted">Structured feedback only. Guest free text is not stored or shown.</p>
              </div>
            </div>
            <div className="feedback-summary-grid">
              {recommendationFeedbackSummary?.windows.map((window) => (
                <div className="feedback-summary-window" data-testid={`recommendation-feedback-window-${window.windowDays}`} key={window.windowDays}>
                  <strong>Last {window.windowDays} days</strong>
                  <p className="muted">
                    Useful: {window.usefulCount} · Not useful: {window.notUsefulCount} · Total: {window.totalFeedbackCount}
                  </p>
                  <div className="feedback-reason-grid">
                    {window.negativeReasons.map((entry) => (
                      <div className="feedback-reason-row" key={entry.reason}>
                        <span>{recommendationFeedbackReasonLabels[entry.reason]}</span>
                        <strong>{entry.count}</strong>
                      </div>
                    ))}
                  </div>
                  {window.actionSuggestions.length ? (
                    <div className="feedback-action-list">
                      {window.actionSuggestions.map((suggestion) => (
                        <div className="feedback-action-row" data-testid={`feedback-action-${window.windowDays}-${suggestion.reason}`} key={suggestion.reason}>
                          {(() => {
                            const target = buildRecommendationFeedbackActionTarget({
                              restaurantSlug: activeRestaurantSlug,
                              actionCode: suggestion.actionCode,
                              reason: suggestion.reason,
                              locale
                            });
                            return (
                              <>
                                <a className="feedback-action-title" href={target.href}>
                                  <strong>
                                    {suggestion.title} · {suggestion.priority === "high" ? "high priority" : "watch"}
                                  </strong>
                                </a>
                                <a className="secondary-button feedback-action-link" href={target.href}>
                                  {target.label}
                                </a>
                              </>
                            );
                          })()}
                          <p className="muted">
                            {recommendationFeedbackReasonLabels[suggestion.reason]}: {suggestion.count} issue(s), {suggestion.sharePercent}% of negative
                            feedback.
                          </p>
                          <p>{suggestion.description}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="muted">No action suggestions yet.</p>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="ops-card" data-testid="recommendation-requests" id="recommendation-requests">
            <div className="section-heading-row">
              <div>
                <h2>Recent recommendation requests</h2>
                <p className="muted">
                  Shows normalized constraints and selected menu item IDs. Guest free text is not shown.
                  {recommendationAuditRetentionPolicy
                    ? ` Retention: ${recommendationAuditRetentionPolicy.retentionDays} days or ${recommendationAuditRetentionPolicy.maxRecordsPerRestaurant} records per restaurant.`
                    : ""}
                </p>
              </div>
              <button className="secondary-button" type="button" onClick={() => void load()}>
                Refresh
              </button>
            </div>
            <div className="ops-form audit-filter-form">
              <label>
                From date
                <input
                  type="date"
                  value={recommendationAuditFilters.createdFrom}
                  onChange={(event) =>
                    setRecommendationAuditFilters({ ...recommendationAuditFilters, createdFrom: event.target.value })
                  }
                />
              </label>
              <label>
                To date
                <input
                  type="date"
                  value={recommendationAuditFilters.createdTo}
                  onChange={(event) => setRecommendationAuditFilters({ ...recommendationAuditFilters, createdTo: event.target.value })}
                />
              </label>
              <label>
                Table
                <select
                  value={recommendationAuditFilters.tableCode}
                  onChange={(event) => setRecommendationAuditFilters({ ...recommendationAuditFilters, tableCode: event.target.value })}
                >
                  <option value="">All tables</option>
                  {bootstrap?.tables.map((table) => (
                    <option key={table.id} value={table.code}>
                      {table.label} ({table.code})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Locale
                <select
                  value={recommendationAuditFilters.locale}
                  onChange={(event) =>
                    setRecommendationAuditFilters({ ...recommendationAuditFilters, locale: event.target.value as RecommendationAuditFilters["locale"] })
                  }
                >
                  <option value="all">All locales</option>
                  <option value="fr">fr</option>
                  <option value="en">en</option>
                  <option value="zh">zh</option>
                </select>
              </label>
              <label>
                Rows
                <select
                  value={recommendationAuditFilters.limit}
                  onChange={(event) => setRecommendationAuditFilters({ ...recommendationAuditFilters, limit: event.target.value })}
                >
                  <option value="10">10</option>
                  <option value="20">20</option>
                  <option value="50">50</option>
                </select>
              </label>
              <label>
                Feedback
                <select
                  value={recommendationAuditFilters.feedbackStatus}
                  onChange={(event) =>
                    setRecommendationAuditFilters({
                      ...recommendationAuditFilters,
                      feedbackStatus: event.target.value as RecommendationFeedbackFilterStatus
                    })
                  }
                >
                  <option value="all">All feedback</option>
                  <option value="none">No feedback</option>
                  <option value="useful">Useful</option>
                  <option value="not_useful">Not useful</option>
                </select>
              </label>
              <label>
                Issue reason
                <select
                  value={recommendationAuditFilters.feedbackReason}
                  onChange={(event) =>
                    setRecommendationAuditFilters({
                      ...recommendationAuditFilters,
                      feedbackReason: event.target.value as RecommendationAuditFilters["feedbackReason"]
                    })
                  }
                >
                  <option value="all">All reasons</option>
                  {Object.entries(recommendationFeedbackReasonLabels).map(([reason, label]) => (
                    <option key={reason} value={reason}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="secondary-button"
                type="button"
                onClick={() =>
                  setRecommendationAuditFilters({
                    createdFrom: "",
                    createdTo: "",
                    tableCode: "",
                    locale: "all",
                    limit: String(recommendationAuditRetentionPolicy?.defaultListLimit ?? 10),
                    feedbackStatus: "all",
                    feedbackReason: "all"
                  })
                }
              >
                Clear filters
              </button>
            </div>
            <p className="muted" data-testid="recommendation-request-filter-summary">
              Showing {recommendationRequests.length} request(s). List capped at {recommendationAuditRetentionPolicy?.maxListLimit ?? 50}.
            </p>
            <div className="ops-list">
              {recommendationRequests.length === 0 ? <p className="muted">No recommendation requests yet.</p> : null}
              {recommendationRequests.map((request) => {
                const budgetCents = request.criteria.budgetCents ?? request.budgetCents ?? null;
                return (
                  <div className="ops-row" data-testid={`recommendation-request-${request.id}`} key={request.id}>
                    <div>
                      <strong>
                        Request {request.id.slice(0, 8)} · {formatDateTime(request.createdAt, locale)}
                      </strong>
                      <p className="muted">
                        Locale: {request.locale} · People: {request.criteria.peopleCount ?? request.partySize ?? "unknown"} · Budget:{" "}
                        {budgetCents === null ? "none" : formatCurrency(budgetCents, "EUR", locale)}
                      </p>
                      <p className="muted">
                        Table session:{" "}
                        {request.tableSession
                          ? `${request.tableSession.tableLabel} (${request.tableSession.tableCode}) · ${request.tableSession.status}`
                          : "not linked"}
                      </p>
                      <p className="muted">
                        Avoid: {codeList(request.criteria.avoid)} · Allergens: {codeList(request.criteria.avoidAllergens)}
                      </p>
                      <p className="muted">
                        Preferences: {codeList(request.criteria.preferences)} · Signature:{" "}
                        {request.criteria.wantsSignature ? "yes" : "no"} · Max spice: {request.criteria.maxSpiceLevel ?? "none"}
                      </p>
                      {request.results.length === 0 ? <p className="notice">No compatible recommendation result was returned.</p> : null}
                      {request.results.map((result) => (
                        <div data-testid={`recommendation-result-${result.id}`} key={result.id}>
                          <p className="muted">
                            Result {result.id.slice(0, 8)} · Menu item IDs: {codeList(result.menuItemIds)}
                          </p>
                          <p>{result.explanation}</p>
                          <p className="muted">{formatRecommendationFeedbackSummary(result.feedback, locale)}</p>
                          <div className="inline-actions recommendation-feedback-actions">
                            <button
                              className={result.feedback?.status === "useful" ? "primary-button" : "secondary-button"}
                              type="button"
                              onClick={() => void saveRecommendationFeedback(result.id, { status: "useful" })}
                            >
                              Mark useful
                            </button>
                            <div className="recommendation-negative-reasons" aria-label="Not useful reasons">
                              {Object.entries(recommendationFeedbackReasonLabels).map(([reason, label]) => (
                                <button
                                  className={result.feedback?.reason === reason ? "primary-button" : "secondary-button"}
                                  key={reason}
                                  type="button"
                                  onClick={() =>
                                    void saveRecommendationFeedback(result.id, {
                                      status: "not_useful",
                                      reason: reason as RecommendationFeedbackReason
                                    })
                                  }
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      ) : null}

      {section === "menu" ? (
        <section className="ops-split">
          <article className="ops-card">
            <h2>Create menu item</h2>
            <form className="ops-form" data-testid="menu-item-create-form" onSubmit={createItem}>
              <label>
                Category
                <select value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })}>
                  {bootstrap?.categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {translationName(category.translations, locale)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Tax rate
                <select value={form.taxRateId} onChange={(event) => setForm({ ...form, taxRateId: event.target.value })}>
                  {bootstrap?.taxRates.map((taxRate) => (
                    <option key={taxRate.id} value={taxRate.id}>
                      {taxRate.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Price EUR
                <input value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} />
              </label>
              <label>
                Name FR
                <input required value={form.nameFr} onChange={(event) => setForm({ ...form, nameFr: event.target.value })} />
              </label>
              <label>
                Name EN
                <input value={form.nameEn} onChange={(event) => setForm({ ...form, nameEn: event.target.value })} />
              </label>
              <label>
                Name ZH
                <input value={form.nameZh} onChange={(event) => setForm({ ...form, nameZh: event.target.value })} />
              </label>
              <label>
                Description FR
                <textarea value={form.descriptionFr} onChange={(event) => setForm({ ...form, descriptionFr: event.target.value })} />
              </label>
              <label>
                Description EN
                <textarea value={form.descriptionEn} onChange={(event) => setForm({ ...form, descriptionEn: event.target.value })} />
              </label>
              <label>
                Description ZH
                <textarea value={form.descriptionZh} onChange={(event) => setForm({ ...form, descriptionZh: event.target.value })} />
              </label>
              <label>
                Allergens
                <div className="checkbox-grid">
                  {bootstrap?.allergens.map((allergen) => (
                    <label key={allergen.id}>
                      <input
                        checked={form.allergenIds.includes(allergen.id)}
                        type="checkbox"
                        onChange={() => setForm({ ...form, allergenIds: toggleArrayValue(form.allergenIds, allergen.id) })}
                      />
                      {allergen.nameFr}
                    </label>
                  ))}
                </div>
              </label>
              <label>
                Dietary tags
                <div className="checkbox-grid">
                  {bootstrap?.dietaryTags.map((tag) => (
                    <label key={tag.id}>
                      <input
                        checked={form.tagIds.includes(tag.id)}
                        type="checkbox"
                        onChange={() => setForm({ ...form, tagIds: toggleArrayValue(form.tagIds, tag.id) })}
                      />
                      {tag.nameFr}
                    </label>
                  ))}
                </div>
              </label>
              <div className="checkbox-grid">
                <label>
                  <input
                    checked={form.isRecommended}
                    type="checkbox"
                    onChange={(event) => setForm({ ...form, isRecommended: event.target.checked })}
                  />
                  Recommended
                </label>
                <label>
                  <input
                    checked={form.isSignature}
                    type="checkbox"
                    onChange={(event) => setForm({ ...form, isSignature: event.target.checked })}
                  />
                  Signature
                </label>
                <label>
                  <input checked={form.isNew} type="checkbox" onChange={(event) => setForm({ ...form, isNew: event.target.checked })} />
                  New
                </label>
                <label>
                  <input
                    checked={form.isAlcohol}
                    type="checkbox"
                    onChange={(event) => setForm({ ...form, isAlcohol: event.target.checked })}
                  />
                  Alcohol
                </label>
              </div>
              <label>
                Spice level
                <input
                  max={5}
                  min={0}
                  type="number"
                  value={form.spiceLevel}
                  onChange={(event) => setForm({ ...form, spiceLevel: Number(event.target.value) })}
                />
              </label>
              <button className="primary-button" type="submit">
                Create item
              </button>
            </form>
          </article>
          <article className="ops-card">
            <h2>Menu items</h2>
            <div className="ops-list">
              {sortedItems.map((item) => (
                <div className="ops-row" key={item.id}>
                  <div>
                    <strong>{translationName(item.translations, locale)}</strong>
                    <p className="muted">
                      {translationName(item.category.translations, locale)} · {formatCurrency(item.basePriceCents, item.currency, locale)} ·{" "}
                      {item.taxRate.name}
                    </p>
                    <p className="muted">
                      {item.isRecommended ? "Recommended · " : ""}
                      {item.isSignature ? "Signature · " : ""}
                      {item.isSoldOut ? "Sold out" : "Available"}
                    </p>
                  </div>
                  <button className="secondary-button" type="button" onClick={() => toggleSoldOut(item)}>
                    {item.isSoldOut ? "Mark available" : "Mark sold out"}
                  </button>
                  <a className="secondary-button" href={`/${locale}/admin/menu-items/${item.id}`}>
                    Edit
                  </a>
                </div>
              ))}
            </div>
          </article>
        </section>
      ) : null}

      {section === "menu-review" ? (
        <section className="ops-card" data-testid="admin-menu-review">
          <div className="ops-card-header">
            <div>
              <h2>Allergens / dietary tags / TVA review</h2>
              <p className="muted">
                Focused review table for restaurant confirmation. Treat inferred data as draft until the kitchen and accounting confirm it.
              </p>
              <p className="muted">Markdown checklist: docs/product/AU_GASCON_TVA_ALLERGEN_REVIEW.md</p>
            </div>
            <div className="inline-actions">
              <a
                className="secondary-button"
                data-testid="review-export-csv"
                href={`/api/admin/menu-review/export?${reviewExportQuery}&format=csv`}
              >
                Export filtered CSV
              </a>
              <a
                className="secondary-button"
                data-testid="review-export-json"
                href={`/api/admin/menu-review/export?${reviewExportQuery}&format=json`}
              >
                Export filtered JSON
              </a>
              <a
                className="secondary-button"
                data-testid="review-export-category-summary"
                href={`/api/admin/menu-review/export?restaurantSlug=${encodeURIComponent(activeRestaurantSlug)}&filter=all&format=category-summary-csv`}
              >
                Category summary CSV
              </a>
              <a
                className="secondary-button"
                data-testid="review-print-pending"
                href={`/api/admin/menu-review/export?restaurantSlug=${encodeURIComponent(activeRestaurantSlug)}&filter=needs-attention&format=html`}
                target="_blank"
                rel="noreferrer"
              >
                Print pending review
              </a>
              <a
                className="secondary-button"
                data-testid="review-signoff-summary"
                href={`/${locale}/admin/menu-review/sign-off?restaurantSlug=${encodeURIComponent(activeRestaurantSlug)}`}
              >
                Sign-off summary
              </a>
              <a
                className="secondary-button"
                data-testid="review-publish-gate"
                href={`/${locale}/admin/menu-review/publish-gate?restaurantSlug=${encodeURIComponent(activeRestaurantSlug)}`}
              >
                Ready check
              </a>
            </div>
          </div>
          <section className="ops-grid ops-summary-grid" aria-label="Review summary">
            <article className="ops-card">
              <h2>Total items</h2>
              <strong>{reviewSummary.total}</strong>
            </article>
            <article className="ops-card">
              <h2>Needs attention</h2>
              <strong>{reviewSummary.needsAttention}</strong>
              <p className="muted">Rows with missing labels or TVA/tag mismatches.</p>
            </article>
            <article className="ops-card">
              <h2>Fully confirmed</h2>
              <strong>{reviewSummary.confirmed}</strong>
              <p className="muted">Rows confirmed for allergens, dietary tags, and TVA.</p>
            </article>
            <article className="ops-card">
              <h2>Missing allergens</h2>
              <strong>{reviewSummary.missingAllergens}</strong>
              <p className="muted">`TO CONFIRM` means unknown, not allergen-free.</p>
            </article>
            <article className="ops-card">
              <h2>Missing dietary tags</h2>
              <strong>{reviewSummary.missingDietaryTags}</strong>
              <p className="muted">Use tags for vegetarian, alcohol, spicy, and other guest-facing filters.</p>
            </article>
            <article className="ops-card">
              <h2>TVA split</h2>
              <strong>
                {reviewSummary.tva10} / {reviewSummary.tva20}
              </strong>
              <p className="muted">TVA 10% / TVA 20% rows.</p>
            </article>
          </section>
          {reviewSummary.alcoholTaxMismatch > 0 ? (
            <p className="danger-text">{reviewSummary.alcoholTaxMismatch} alcohol row(s) are not using TVA 20%.</p>
          ) : null}
          {latestTaggingAuditSummary ? (
            <section className="review-audit-summary" data-testid="review-bulk-tagging-summary">
              <div>
                <h3>Latest bulk tagging</h3>
                <p className="muted">
                  {latestTaggingAuditSummary.termKey} · {formatDateTime(latestTaggingAuditSummary.createdAt, locale)}
                </p>
                <p className="muted">
                  Dietary codes: {codeList(latestTaggingAuditSummary.appliedDietaryTagCodes)} · Allergen codes:{" "}
                  {codeList(latestTaggingAuditSummary.appliedAllergenCodes)}
                </p>
                <p className="muted">
                  New links: {latestTaggingAuditSummary.createdMenuItemTagLinks + latestTaggingAuditSummary.createdMenuItemAllergenLinks} ·
                  Review reset: {codeList(latestTaggingAuditSummary.reviewResetFields)}
                </p>
                <p className="muted">Affected items: {latestTaggingAuditSummary.affectedItemNames.slice(0, 6).join(", ")}</p>
              </div>
              {latestTaggingAuditReviewHref ? (
                <a className="secondary-button" href={latestTaggingAuditReviewHref}>
                  Focus affected rows
                </a>
              ) : null}
            </section>
          ) : null}
          {pilotReviewItems.length > 0 ? (
            <section className="pilot-review-wizard" data-testid="pilot-review-wizard">
              <div className="section-heading-row">
                <div>
                  <h3>Au Gascon pilot review</h3>
                  <p className="muted">
                    Guided review for the 10 Softs pilot rows. Source notes still need a real restaurant source before publication evidence.
                  </p>
                </div>
                <div className="inline-actions">
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => {
                      setFocusedReviewItemIds(pilotReviewItems.map((item) => item.id));
                      setReviewFilter("all");
                    }}
                  >
                    Focus pilot rows
                  </button>
                  <a
                    className="secondary-button"
                    href={`/${locale}/admin/menu-review/publish-gate?restaurantSlug=${encodeURIComponent(activeRestaurantSlug)}`}
                  >
                    Open ready check
                  </a>
                </div>
              </div>
              <div className="pilot-step-tabs" role="group" aria-label="Pilot review steps">
                {(Object.keys(pilotStepLabels) as PilotReviewStep[]).map((step) => (
                  <button className={pilotStep === step ? "pill pill-active" : "pill"} key={step} type="button" onClick={() => setPilotStep(step)}>
                    {pilotStepLabels[step]}
                  </button>
                ))}
              </div>
              <div className="pilot-review-summary" data-testid="pilot-review-summary">
                <span>
                  <strong>{pilotReadyCount}</strong> ready
                </span>
                <span>
                  <strong>{pilotReadiness.length - pilotReadyCount}</strong> still blocked
                </span>
                <span>
                  <strong>{pilotReviewItems.length}</strong> pilot rows
                </span>
              </div>
              <div className="ops-list">
                {pilotReadiness.map(({ item, draft, messages, ready }) => (
                  <div className="pilot-review-row" data-testid="pilot-review-row" key={item.id}>
                    <div className="pilot-review-main">
                      <strong>
                        {translationName(item.translations, locale)} {item.sku ? `· ${item.sku}` : ""}
                      </strong>
                      <p className="muted">
                        {formatCurrency(item.basePriceCents, item.currency, locale)} · {item.taxRate.name} · Allergens: {allergenList(item)} · Tags:{" "}
                        {dietaryTagList(item)}
                      </p>
                      <div className="pilot-status-chips" aria-label="Pilot row statuses">
                        <span className={draft.allergenStatus === "CONFIRMED" ? "badge badge-accent" : "badge badge-danger"}>
                          Allergens: {reviewStatusLabel(draft.allergenStatus)}
                        </span>
                        <span className={draft.dietaryTagStatus === "CONFIRMED" ? "badge badge-accent" : "badge badge-danger"}>
                          Tags: {reviewStatusLabel(draft.dietaryTagStatus)}
                        </span>
                        <span className={draft.tvaStatus === "CONFIRMED" ? "badge badge-accent" : "badge badge-danger"}>
                          TVA: {reviewStatusLabel(draft.tvaStatus)}
                        </span>
                      </div>
                      {pilotStep === "readiness" ? (
                        <p className={ready ? "review-ok" : "danger-text"}>
                          {ready ? "Ready for locked publication evidence." : messages.join("; ")}
                        </p>
                      ) : null}
                    </div>
                    <div className="pilot-review-controls">
                      {pilotStep === "owner" ? (
                        <>
                          <p className="muted">Confirm labels, standalone online scope, and whether the row needs menu-item edits.</p>
                          <a className="secondary-button" href={`/${locale}/admin/menu-items/${item.id}?restaurantSlug=${encodeURIComponent(activeRestaurantSlug)}`}>
                            Edit item fields
                          </a>
                        </>
                      ) : null}
                      {pilotStep === "kitchen" ? (
                        <div className="review-status-grid">
                          <label>
                            Kitchen allergen status
                            <select
                              value={draft.allergenStatus}
                              onChange={(event) => updateReviewDraft(item.id, { allergenStatus: event.target.value as ComplianceReviewStatus })}
                            >
                              <option value="NEEDS_REVIEW">Still needs kitchen review</option>
                              <option value="CONFIRMED">Kitchen confirmed</option>
                              <option value="REJECTED">Kitchen rejected</option>
                            </select>
                          </label>
                          <label>
                            Kitchen dietary status
                            <select
                              value={draft.dietaryTagStatus}
                              onChange={(event) => updateReviewDraft(item.id, { dietaryTagStatus: event.target.value as ComplianceReviewStatus })}
                            >
                              <option value="NEEDS_REVIEW">Still needs kitchen review</option>
                              <option value="CONFIRMED">Kitchen confirmed</option>
                              <option value="REJECTED">Kitchen rejected</option>
                            </select>
                          </label>
                        </div>
                      ) : null}
                      {pilotStep === "accounting" ? (
                        <div className="review-status-grid">
                          <label>
                            Accounting TVA status
                            <select
                              value={draft.tvaStatus}
                              onChange={(event) => updateReviewDraft(item.id, { tvaStatus: event.target.value as ComplianceReviewStatus })}
                            >
                              <option value="NEEDS_REVIEW">Still needs accounting review</option>
                              <option value="CONFIRMED">Accounting confirmed</option>
                              <option value="REJECTED">Accounting rejected</option>
                            </select>
                          </label>
                        </div>
                      ) : null}
                      <textarea
                        className="review-notes pilot-notes"
                        placeholder="Source notes: recipe, supplier label, bottle label, accounting check, or owner decision"
                        value={draft.notes}
                        onChange={(event) => updateReviewDraft(item.id, { notes: event.target.value })}
                      />
                      <button className="secondary-button" type="button" onClick={() => saveComplianceReview(item)}>
                        Save pilot row
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
          <section className="review-workbench" data-testid="review-workbench" aria-label="Menu review workbench">
            <div>
              <p className="eyebrow">Review queue</p>
              <h3>{focusedReviewItemIds.length > 0 ? "Focused rows" : reviewFilterLabels[reviewFilter]}</h3>
              <p className="muted">
                {focusedReviewItemIds.length > 0
                  ? "Only rows linked from the source workflow are shown."
                  : "Visible counts follow the selected filter and current draft statuses."}
              </p>
            </div>
            <div className="review-workbench-metrics" aria-label="Review queue metrics">
              <span>
                <strong>{reviewQueueSummary.visible}</strong> visible
              </span>
              <span>
                <strong>{reviewQueueSummary.visibleBlocked}</strong> blocked
              </span>
              <span>
                <strong>{reviewQueueSummary.visibleReady}</strong> safe
              </span>
              <span className={reviewQueueSummary.unsavedDrafts > 0 ? "review-draft-warning" : undefined}>
                <strong>{reviewQueueSummary.unsavedDrafts}</strong> unsaved
              </span>
            </div>
            <div className="inline-actions">
              <button
                className="secondary-button"
                data-testid="review-batch-confirm-safe"
                disabled={batchReviewing}
                type="button"
                onClick={batchConfirmSafeReviewRows}
              >
                {batchReviewing ? "Confirming safe rows..." : "Confirm safe rows"}
              </button>
              <a className="secondary-button" href={`/api/admin/menu-review/export?${reviewExportQuery}&format=csv`}>
                Export current view
              </a>
              <a className="secondary-button" href={`/${locale}/admin/menu-review/publish-gate?restaurantSlug=${encodeURIComponent(activeRestaurantSlug)}`}>
                Open ready check
              </a>
            </div>
          </section>
          <div className="inline-actions review-filter-actions" role="group" aria-label="Review filters">
            {(["needs-attention", "unconfirmed", "confirmed", "all"] as const).map((filter) => (
              <button
                className={reviewFilter === filter ? "pill pill-active" : "pill"}
                disabled={focusedReviewItemIds.length > 0}
                data-testid={`review-filter-${filter}`}
                key={filter}
                type="button"
                onClick={() => setReviewFilter(filter)}
              >
                {reviewFilterLabels[filter]}
              </button>
            ))}
          </div>
          {focusedReviewItemIds.length > 0 ? (
            <p className="notice" data-testid="focused-review-item">
              {focusedReviewItemIds.length === 1
                ? "Focused on one menu item from a review workflow."
                : `Focused on ${focusedReviewItemIds.length} menu items from a review workflow.`}{" "}
              {reviewReturnTo ? (
                <a className="secondary-button" href={reviewReturnTo}>
                  {reviewReturnLabel}
                </a>
              ) : null}
              <button className="secondary-button" type="button" onClick={() => setFocusedReviewItemIds([])}>
                Show review list
              </button>
            </p>
          ) : null}
          <div className="review-table-wrap">
            <table className="review-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>TVA</th>
                  <th>Alcohol</th>
                  <th>Allergens</th>
                  <th>Dietary tags</th>
                  <th>Review flags</th>
                  <th>Confirmation</th>
                  <th>Notes</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredReviewItems.map((item) => {
                  const draft = reviewDrafts[item.id] ?? reviewDraftFromItem(item);
                  const flags = menuReviewFlags(item, draft);
                  const needsAttention = menuReviewNeedsAttention(item, draft);
                  return (
                    <tr className={focusedReviewItemIds.includes(item.id) ? "review-row-focused" : undefined} data-testid="review-row" key={item.id}>
                      <td>
                        <strong>{translationName(item.translations, locale)}</strong>
                        <span className="muted">{item.isActive ? "active" : "inactive"}</span>
                        {item.complianceReview?.reviewedAt ? (
                          <span className="muted">
                            reviewed {formatDateTime(item.complianceReview.reviewedAt, locale)} by{" "}
                            {item.complianceReview.reviewedBy?.name ?? "unknown"}
                          </span>
                        ) : (
                          <span className="muted">not reviewed</span>
                        )}
                      </td>
                      <td>{translationName(item.category.translations, locale)}</td>
                      <td>{formatCurrency(item.basePriceCents, item.currency, locale)}</td>
                      <td>
                        {item.taxRate.name}
                        <span className="muted">{item.taxRate.rate}</span>
                      </td>
                      <td>{item.isAlcohol ? "yes" : "no"}</td>
                      <td>{allergenList(item)}</td>
                      <td>{dietaryTagList(item)}</td>
                      <td>
                        <span className={needsAttention ? "review-flag" : "review-ok"}>{flags.map(reviewFlagLabel).join(", ")}</span>
                      </td>
                      <td>
                        <div className="review-status-grid">
                          <label>
                            Allergens
                            <select
                              data-testid="review-allergen-status"
                              value={draft.allergenStatus}
                              onChange={(event) => updateReviewDraft(item.id, { allergenStatus: event.target.value as ComplianceReviewStatus })}
                            >
                              <option value="NEEDS_REVIEW">Needs review</option>
                              <option value="CONFIRMED">Confirmed</option>
                              <option value="REJECTED">Rejected</option>
                            </select>
                          </label>
                          <label>
                            Tags
                            <select
                              data-testid="review-dietary-status"
                              value={draft.dietaryTagStatus}
                              onChange={(event) => updateReviewDraft(item.id, { dietaryTagStatus: event.target.value as ComplianceReviewStatus })}
                            >
                              <option value="NEEDS_REVIEW">Needs review</option>
                              <option value="CONFIRMED">Confirmed</option>
                              <option value="REJECTED">Rejected</option>
                            </select>
                          </label>
                          <label>
                            TVA
                            <select
                              data-testid="review-tva-status"
                              value={draft.tvaStatus}
                              onChange={(event) => updateReviewDraft(item.id, { tvaStatus: event.target.value as ComplianceReviewStatus })}
                            >
                              <option value="NEEDS_REVIEW">Needs review</option>
                              <option value="CONFIRMED">Confirmed</option>
                              <option value="REJECTED">Rejected</option>
                            </select>
                          </label>
                        </div>
                      </td>
                      <td>
                        <textarea
                          className="review-notes"
                          data-testid="review-notes"
                          placeholder="Restaurant confirmation notes"
                          value={draft.notes}
                          onChange={(event) => updateReviewDraft(item.id, { notes: event.target.value })}
                        />
                      </td>
                      <td>
                        <div className="inline-actions">
                          <button className="secondary-button" data-testid="review-save" type="button" onClick={() => saveComplianceReview(item)}>
                            Save review
                          </button>
                          <a className="secondary-button" href={`/${locale}/admin/menu-items/${item.id}?restaurantSlug=${encodeURIComponent(activeRestaurantSlug)}`}>
                            Edit fields
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {section === "categories" ? (
        <section className="ops-grid">
          <article className="ops-card">
            <h2>Create category</h2>
            <form className="ops-form" data-testid="category-create-form" onSubmit={createCategory}>
              <label>
                Name FR
                <input data-testid="category-name-fr" value={categoryForm.fr} onChange={(event) => setCategoryForm({ ...categoryForm, fr: event.target.value })} />
              </label>
              <label>
                Name EN
                <input data-testid="category-name-en" value={categoryForm.en} onChange={(event) => setCategoryForm({ ...categoryForm, en: event.target.value })} />
              </label>
              <label>
                Name ZH
                <input data-testid="category-name-zh" value={categoryForm.zh} onChange={(event) => setCategoryForm({ ...categoryForm, zh: event.target.value })} />
              </label>
              <label>
                Sort order
                <input
                  data-testid="category-sort-order"
                  type="number"
                  value={categoryForm.sortOrder}
                  onChange={(event) => setCategoryForm({ ...categoryForm, sortOrder: Number(event.target.value) })}
                />
              </label>
              <button className="primary-button" data-testid="category-create-submit" type="submit">
                Create category
              </button>
            </form>
          </article>
          {bootstrap?.categories.map((category) => (
            <article className="ops-card" key={category.id}>
              <h2>{translationName(category.translations, locale)}</h2>
              <p className="muted">Sort order {category.sortOrder}</p>
              <form className="ops-form" data-testid={`category-edit-${category.id}`} onSubmit={(event) => updateCategory(event, category)}>
                <label>
                  Name FR
                  <input name="nameFr" defaultValue={category.translations.find((row) => row.locale === "fr")?.name ?? ""} />
                </label>
                <label>
                  Name EN
                  <input name="nameEn" defaultValue={category.translations.find((row) => row.locale === "en")?.name ?? ""} />
                </label>
                <label>
                  Name ZH
                  <input name="nameZh" defaultValue={category.translations.find((row) => row.locale === "zh")?.name ?? ""} />
                </label>
                <label>
                  Sort order
                  <input name="sortOrder" type="number" defaultValue={category.sortOrder} />
                </label>
                <button className="secondary-button" type="submit">
                  Save category
                </button>
              </form>
              <button className="secondary-button" type="button" onClick={() => renameCategory(category)}>
                Rename
              </button>
            </article>
          ))}
        </section>
      ) : null}

      {section === "tables" ? (
        <>
          <section className="ops-card table-session-center" data-testid="admin-table-session-center">
            <div className="section-heading-row">
              <div>
                <h2>Open table sessions</h2>
                <p className="muted">Close old QR sessions after service. Active orders should be served, cancelled, or rejected first.</p>
              </div>
              <button className="secondary-button" type="button" onClick={() => void load()}>
                Refresh
              </button>
            </div>
            {tableSessions.length === 0 ? <p className="muted">No open table sessions.</p> : null}
            {tableSessions.length > 0 ? (
              <div className="review-table-wrap">
                <table className="review-table compact-review-table">
                  <thead>
                    <tr>
                      <th>Table</th>
                      <th>Opened</th>
                      <th>Orders</th>
                      <th>Latest order</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tableSessions.map((session) => (
                      <tr className={session.needsAttention ? "table-row-attention" : ""} key={session.id}>
                        <td>
                          <strong>{session.table.label}</strong>
                          <span className="muted">
                            {session.table.code}
                            {session.table.zone ? ` · ${session.table.zone}` : ""}
                          </span>
                        </td>
                        <td>
                          {formatDateTime(session.openedAt, locale)}
                          <span className="muted">Open {durationLabel(session.ageMinutes)}</span>
                        </td>
                        <td>
                          <strong>{session.activeOrderCount}</strong> active
                          <span className="muted">{session.orderCount} total</span>
                        </td>
                        <td>
                          {session.latestOrder ? (
                            <>
                              <strong>{session.latestOrder.orderCode}</strong>
                              <span className="muted">{session.latestOrder.status}</span>
                            </>
                          ) : (
                            <span className="muted">No orders yet</span>
                          )}
                        </td>
                        <td>
                          <button className="secondary-button danger-button" type="button" onClick={() => closeAdminTableSession(session)}>
                            Close session
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </section>
          <section className="ops-grid">
            <article className="ops-card">
              <h2>Create table</h2>
              <form className="ops-form" data-testid="table-create-form" onSubmit={createTable}>
              <label>
                Code
                <input data-testid="table-code" value={tableForm.code} onChange={(event) => setTableForm({ ...tableForm, code: event.target.value })} />
              </label>
              <label>
                Label
                <input data-testid="table-label" value={tableForm.label} onChange={(event) => setTableForm({ ...tableForm, label: event.target.value })} />
              </label>
              <label>
                Zone
                <input data-testid="table-zone" value={tableForm.zone} onChange={(event) => setTableForm({ ...tableForm, zone: event.target.value })} />
              </label>
              <label>
                Seats
                <input
                  data-testid="table-seats"
                  type="number"
                  value={tableForm.seats}
                  onChange={(event) => setTableForm({ ...tableForm, seats: Number(event.target.value) })}
                />
              </label>
              <button className="primary-button" data-testid="table-create-submit" type="submit">
                Create table
              </button>
            </form>
            </article>
            {bootstrap?.tables.map((table) => (
            <article className="ops-card" key={table.id}>
              <h2>{table.label}</h2>
              <p className="muted">
                Code {table.code} · {table.zone ?? "No zone"} · {table.seats ?? "-"} seats
              </p>
              <p>{table.isActive ? "Active" : "Inactive"}</p>
              <form className="ops-form" data-testid={`table-edit-${table.id}`} onSubmit={(event) => updateTable(event, table)}>
                <label>
                  Code
                  <input name="code" defaultValue={table.code} />
                </label>
                <label>
                  Label
                  <input name="label" defaultValue={table.label} />
                </label>
                <label>
                  Zone
                  <input name="zone" defaultValue={table.zone ?? ""} />
                </label>
                <label>
                  Seats
                  <input name="seats" type="number" min={1} max={30} defaultValue={table.seats ?? 1} />
                </label>
                <label>
                  <input name="isActive" type="checkbox" defaultChecked={table.isActive} />
                  Active
                </label>
                <button className="secondary-button" type="submit">
                  Save table
                </button>
              </form>
              <button className="secondary-button" type="button" onClick={() => toggleTableActive(table)}>
                {table.isActive ? "Disable" : "Enable"}
              </button>
            </article>
            ))}
          </section>
        </>
      ) : null}

      {section === "qrcodes" ? (
        <section className="qr-print-section" data-testid="qr-print-section">
          <div className="ops-card qr-print-header">
            <div>
              <h2>QR code print sheet</h2>
              <p className="muted">
                Print one card per table after the menu has been reviewed and locked. Payment, POS, and AI are not connected to these QR
                codes.
              </p>
              {publicationStatus?.drift ? (
                <p
                  className={publicationStatus.drift.status === "current_locked" ? "review-ok" : "danger-text"}
                  data-testid="qr-publication-readiness"
                >
                  {publicationStatus.drift.status === "current_locked"
                    ? `Ready to print with locked menu v${publicationStatus.drift.lockedVersion} (${publicationStatus.currentChecksum.slice(0, 12)}).`
                    : `${publicationStatus.drift.message} Changed ${publicationStatus.drift.counts.changedItems}, added ${publicationStatus.drift.counts.addedItems}, removed ${publicationStatus.drift.counts.removedItems}.`}
                </p>
              ) : (
                <p className="danger-text" data-testid="qr-publication-readiness">
                  Menu publication status is unavailable. Verify the publish gate before printing.
                </p>
              )}
            </div>
            <button
              className="secondary-button no-print"
              data-testid="qr-print-button"
              type="button"
              disabled={publicationStatus?.drift?.status !== "current_locked"}
              onClick={() => window.print()}
            >
              Print QR sheet
            </button>
          </div>
          <div className="ops-grid qr-print-grid">
            {qrCodes.map((qrCode) => (
              <article className="ops-card qr-print-card" data-testid="qr-print-card" key={qrCode.id}>
                <div>
                  <p className="eyebrow">Table QR</p>
                  <h2>{qrCode.table.label}</h2>
                  <p className="muted">
                    Code: <strong>{qrCode.table.code}</strong>
                    {qrCode.table.zone ? <> | Zone: {qrCode.table.zone}</> : null}
                  </p>
                </div>
                <QRCodePreview label={`QR code for ${qrCode.table.label}`} url={qrCode.url} />
                <div className="qr-print-instructions">
                  <strong>Scan to order at this table.</strong>
                  <span>Commande sur place uniquement. Paiement au comptoir ou auprès du serveur.</span>
                  <span>
                    Menu version:{" "}
                    {publicationStatus?.drift?.status === "current_locked"
                      ? `v${publicationStatus.drift.lockedVersion} · ${publicationStatus.currentChecksum.slice(0, 12)}`
                      : "not locked for printing"}
                  </span>
                </div>
                <p className="muted qr-url">{qrCode.url}</p>
                <p>Last used: {formatDateTime(qrCode.lastUsedAt, locale) || "Never"}</p>
                <button className="secondary-button no-print" type="button" onClick={() => navigator.clipboard?.writeText(qrCode.url)}>
                  Copy URL
                </button>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {section === "users" ? (
        <section className="ops-split">
          <article className="ops-card">
            <h2>Create staff user</h2>
            <UserCreateForm onCreated={load} query={query} />
          </article>
          <InvitationPanel query={query} />
          <PasswordChangeForm />
          <MfaSetupPanel />
          <SessionManagementPanel />
          {users.map((user) => (
            <article className="ops-card" key={user.id}>
              <h2>{user.name}</h2>
              <p className="muted">
                {user.email} · {user.role}
              </p>
              <p>{user.isActive ? "Active" : "Inactive"}</p>
              <p className="muted">Permissions: {roleCapabilities(user.role).join(", ") || "none"}</p>
              <form className="ops-form" data-testid={`user-edit-${user.id}`} onSubmit={(event) => updateUser(event, user)}>
                <label>
                  Name
                  <input name="name" defaultValue={user.name} />
                </label>
                <label>
                  Role
                  <select name="role" defaultValue={user.role}>
                    <option value="WAITER">WAITER</option>
                    <option value="KITCHEN">KITCHEN</option>
                    <option value="MANAGER">MANAGER</option>
                    <option value="OWNER">OWNER</option>
                  </select>
                </label>
                <label>
                  New password
                  <input name="newPassword" type="password" placeholder="Leave blank to keep current password" />
                </label>
                <label>
                  <input name="isActive" type="checkbox" defaultChecked={user.isActive} />
                  Active
                </label>
                <button className="secondary-button" type="submit">
                  Save user
                </button>
              </form>
              <button className="secondary-button" type="button" onClick={() => toggleUserActive(user)}>
                {user.isActive ? "Disable" : "Enable"}
              </button>
            </article>
          ))}
          <article className="ops-card">
            <h2>User management boundary</h2>
            <p className="muted">
              Invitations, password reset, MFA, and session management are available. Production still requires real email provider
              configuration and reviewed auth settings.
            </p>
          </article>
        </section>
      ) : null}

      {section === "orders" ? (
        <section className="ops-card">
          <div className="ops-section-header">
            <div>
              <h2>Order history</h2>
              <p className="muted">
                Recent orders for manager review. Payment is still handled outside Smart Menu; totals are order snapshots.
              </p>
            </div>
            <div className="metric-mini">
              <span>{visibleAdminOrders.length} orders</span>
              <strong>{formatCurrency(visibleAdminOrderTotalCents, visibleAdminOrders[0]?.currency ?? "EUR", locale)}</strong>
            </div>
          </div>
          <div className="ops-toolbar">
            <label>
              Status
              <select value={orderStatusFilter} onChange={(event) => setOrderStatusFilter(event.target.value)}>
                <option value="all">All active and closed</option>
                {["SUBMITTED", "ACCEPTED", "PREPARING", "READY", "SERVED", "CANCELLED", "REJECTED"].map((status) => (
                  <option key={status} value={status}>
                    {formatOrderStatus(status, locale)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Search
              <input
                type="search"
                placeholder="Order, table, or dish"
                value={orderSearch}
                onChange={(event) => setOrderSearch(event.target.value)}
              />
            </label>
          </div>
          <div className="ops-list">
            {visibleAdminOrders.length === 0 ? <p className="muted">No orders match these filters.</p> : null}
            {visibleAdminOrders.map((order) => (
              <article className="ops-row" key={order.id}>
                <div>
                  <strong>
                    {order.orderCode} · {order.tableLabel}
                  </strong>
                  <p className="muted">
                    {formatOrderStatus(order.status, locale)} · {formatDateTime(order.submittedAt, locale)} · {order.items.length} item(s)
                  </p>
                  {order.customerNote ? <p className="notice">Guest note: {order.customerNote}</p> : null}
                  {order.statusReason ? <p className="danger-text">Reason: {order.statusReason}</p> : null}
                  <ul className="cart-modifier-list">
                    {order.items.map((item) => (
                      <li key={item.id}>
                        {item.quantity}x {item.name} · {formatOrderStatus(item.status, locale)}
                        {item.modifiers.length > 0 ? ` · ${item.modifiers.map((modifier) => modifier.name).join(", ")}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="metric-mini">
                  <span>{order.paymentStatus}</span>
                  <strong>{formatCurrency(order.grandTotalCents, order.currency, locale)}</strong>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {section === "audit" ? (
        <section className="ops-card">
          <h2>Audit log</h2>
          <p className="muted">Recent admin mutations. No secrets or raw password values are recorded.</p>
          <div className="ops-list">
            {auditLogs.length === 0 ? <p className="muted">No audit entries yet.</p> : null}
            {auditLogs.map((log) => (
              <div className="ops-row" key={log.id}>
                <div>
                  <strong>{log.action}</strong>
                  <p className="muted">
                    {log.entityType}
                    {log.entityId ? ` ${log.entityId}` : ""} · {formatDateTime(log.createdAt, locale)}
                  </p>
                  <p className="muted">
                    Actor: {log.user ? `${log.user.name} (${log.user.role})` : "system or deleted user"}
                  </p>
                  {auditSummary(log.metadata) ? (
                    <details className="audit-details">
                      <summary>
                        Changed fields: {auditSummary(log.metadata)?.fields || "not recorded"}
                        {auditSummary(log.metadata)?.passwordChanged ? " · password changed" : ""}
                      </summary>
                      <p className="muted">Before:</p>
                      <pre>{auditSummary(log.metadata)?.before || "not recorded"}</pre>
                      <p className="muted">After:</p>
                      <pre>{auditSummary(log.metadata)?.after || "not recorded"}</pre>
                    </details>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}

function UserCreateForm({ onCreated, query }: { onCreated(): Promise<void>; query: string }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("WAITER");
  const [initialPassword, setInitialPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await readJson(`/api/admin/users?${query}`, {
        method: "POST",
        body: JSON.stringify({ email, name, role, initialPassword })
      });
      setEmail("");
      setName("");
      setInitialPassword("");
      setError(null);
      await onCreated();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create user");
    }
  }

  return (
    <form className="ops-form" data-testid="user-create-form" onSubmit={submit}>
      <label>
        Email
        <input data-testid="user-email" value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <label>
        Name
        <input data-testid="user-name" value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label>
        Role
        <select data-testid="user-role" value={role} onChange={(event) => setRole(event.target.value)}>
          <option value="WAITER">WAITER</option>
          <option value="KITCHEN">KITCHEN</option>
          <option value="MANAGER">MANAGER</option>
          <option value="OWNER">OWNER</option>
        </select>
      </label>
      <label>
        Initial password
        <input data-testid="user-initial-password" type="password" value={initialPassword} onChange={(event) => setInitialPassword(event.target.value)} />
      </label>
      {error ? <p className="danger-text">{error}</p> : null}
      <button className="primary-button" data-testid="user-create-submit" type="submit">
        Create user
      </button>
    </form>
  );
}
