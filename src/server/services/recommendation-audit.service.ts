import type { Prisma } from "@prisma/client";
import {
  createRecommendationAuditRecord,
  listRecommendationAuditRecords,
  pruneRecommendationAuditRecords
} from "@/server/repositories/recommendation.repository";
import {
  recommendationFeedbackFilterStatusToDb,
  recommendationFeedbackReasonToDb,
  recommendationFeedbackToApi
} from "@/server/services/recommendation-feedback.service";
import type { RecommendationFeedbackFilterStatusInput, RecommendationFeedbackReasonInput } from "@/server/schemas/recommendation.schema";
import type { NormalizedRecommendationCriteriaDTO, RecommendationPlanDTO } from "@/types/recommendation";

export const recommendationAuditRetentionPolicy = {
  retentionDays: 90,
  maxRecordsPerRestaurant: 500,
  defaultListLimit: 10,
  maxListLimit: 50
} as const;

const millisecondsPerDay = 24 * 60 * 60 * 1000;

type JsonObject = Record<string, Prisma.JsonValue | undefined>;

function asObject(value: Prisma.JsonValue): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonObject) : {};
}

function stringArray(value: Prisma.JsonValue | undefined) {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

function stringValue(value: Prisma.JsonValue | undefined) {
  return typeof value === "string" ? value : null;
}

function numberValue(value: Prisma.JsonValue | undefined) {
  return typeof value === "number" ? value : null;
}

function booleanValue(value: Prisma.JsonValue | undefined) {
  return typeof value === "boolean" ? value : false;
}

function menuItemIds(value: Prisma.JsonValue) {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

function clampListLimit(limit?: number) {
  return Math.max(1, Math.min(limit ?? recommendationAuditRetentionPolicy.defaultListLimit, recommendationAuditRetentionPolicy.maxListLimit));
}

export async function recordRecommendationAudit(input: {
  restaurantId: string;
  tableSessionId?: string | null;
  criteria: NormalizedRecommendationCriteriaDTO;
  plans: RecommendationPlanDTO[];
}) {
  const record = await createRecommendationAuditRecord(input);
  await pruneRecommendationAuditRecords({
    restaurantId: input.restaurantId,
    before: new Date(Date.now() - recommendationAuditRetentionPolicy.retentionDays * millisecondsPerDay),
    retainCount: recommendationAuditRetentionPolicy.maxRecordsPerRestaurant
  });
  return record;
}

export async function listRecommendationAudit(input: {
  restaurantId: string;
  limit?: number;
  createdFrom?: Date;
  createdTo?: Date;
  tableCode?: string;
  locale?: string;
  feedbackStatus?: RecommendationFeedbackFilterStatusInput;
  feedbackReason?: RecommendationFeedbackReasonInput;
}) {
  const records = await listRecommendationAuditRecords({
    ...input,
    limit: clampListLimit(input.limit),
    feedbackStatus: input.feedbackStatus ? recommendationFeedbackFilterStatusToDb(input.feedbackStatus) : undefined,
    feedbackReason: input.feedbackReason ? recommendationFeedbackReasonToDb(input.feedbackReason) : undefined
  });
  return records.map((record) => {
    const constraints = asObject(record.constraints);
    return {
      id: record.id,
      createdAt: record.createdAt.toISOString(),
      locale: record.locale,
      partySize: record.partySize,
      budgetCents: record.budgetCents,
      tableSession: record.tableSession
        ? {
            id: record.tableSession.id,
            status: record.tableSession.status,
            tableCode: record.tableSession.table.code,
            tableLabel: record.tableSession.table.label
          }
        : null,
      criteria: {
        peopleCount: numberValue(constraints.peopleCount),
        budgetCents: numberValue(constraints.budgetCents),
        avoid: stringArray(constraints.avoid),
        avoidAllergens: stringArray(constraints.avoidAllergens),
        preferences: stringArray(constraints.preferences),
        wantsSignature: booleanValue(constraints.wantsSignature),
        maxSpiceLevel: numberValue(constraints.maxSpiceLevel),
        language: stringValue(constraints.language)
      },
      results: record.results.map((result) => ({
        id: result.id,
        menuItemIds: menuItemIds(result.menuItemIds),
        explanation: result.explanation,
        createdAt: result.createdAt.toISOString(),
        feedback: recommendationFeedbackToApi(result.feedback)
      }))
    };
  });
}
