import { db } from "@/lib/db";
import type { Prisma, RecommendationFeedbackReason, RecommendationFeedbackStatus } from "@prisma/client";
import type { NormalizedRecommendationCriteriaDTO, RecommendationPlanDTO } from "@/types/recommendation";

export async function findOpenTableSessionForRecommendation(input: { restaurantId: string; sessionToken?: string }) {
  if (!input.sessionToken) return null;
  return db.tableSession.findFirst({
    where: {
      restaurantId: input.restaurantId,
      sessionToken: input.sessionToken,
      status: "OPEN"
    },
    select: { id: true }
  });
}

export async function createRecommendationAuditRecord(input: {
  restaurantId: string;
  tableSessionId?: string | null;
  criteria: NormalizedRecommendationCriteriaDTO;
  plans: RecommendationPlanDTO[];
}) {
  const constraints: Prisma.InputJsonObject = {
    peopleCount: input.criteria.peopleCount,
    budgetCents: input.criteria.budgetCents,
    avoid: input.criteria.avoid,
    avoidAllergens: input.criteria.avoidAllergens,
    preferences: input.criteria.preferences,
    wantsSignature: input.criteria.wantsSignature,
    maxSpiceLevel: input.criteria.maxSpiceLevel,
    language: input.criteria.language,
    unsupportedAvoidTerms: input.criteria.unsupportedAvoidTerms
  };
  return db.aiRecommendationRequest.create({
    data: {
      restaurantId: input.restaurantId,
      tableSessionId: input.tableSessionId ?? null,
      locale: input.criteria.language,
      partySize: input.criteria.peopleCount,
      budgetCents: input.criteria.budgetCents,
      constraints,
      results: {
        create: input.plans.map((plan) => ({
          menuItemIds: plan.items.map((item) => item.menuItemId),
          explanation: plan.reason
        }))
      }
    },
    include: { results: true }
  });
}

export async function pruneRecommendationAuditRecords(input: { restaurantId: string; before: Date; retainCount: number }) {
  await db.aiRecommendationRequest.deleteMany({
    where: {
      restaurantId: input.restaurantId,
      createdAt: { lt: input.before }
    }
  });

  const recordsOverLimit = await db.aiRecommendationRequest.findMany({
    where: { restaurantId: input.restaurantId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: input.retainCount,
    select: { id: true }
  });

  if (recordsOverLimit.length === 0) return;
  await db.aiRecommendationRequest.deleteMany({
    where: {
      restaurantId: input.restaurantId,
      id: { in: recordsOverLimit.map((record) => record.id) }
    }
  });
}

export async function listRecommendationAuditRecords(input: {
  restaurantId: string;
  limit?: number;
  createdFrom?: Date;
  createdTo?: Date;
  tableCode?: string;
  locale?: string;
  feedbackStatus?: RecommendationFeedbackStatus | "NONE";
  feedbackReason?: RecommendationFeedbackReason;
}) {
  const createdAt: Prisma.DateTimeFilter = {};
  if (input.createdFrom) createdAt.gte = input.createdFrom;
  if (input.createdTo) createdAt.lte = input.createdTo;
  const resultWhere: Prisma.AiRecommendationResultWhereInput = {};
  if (input.feedbackStatus === "NONE") {
    resultWhere.feedback = { is: null };
  } else if (input.feedbackStatus) {
    resultWhere.feedback = { is: { status: input.feedbackStatus, ...(input.feedbackReason ? { reason: input.feedbackReason } : {}) } };
  } else if (input.feedbackReason) {
    resultWhere.feedback = { is: { reason: input.feedbackReason } };
  }
  const where: Prisma.AiRecommendationRequestWhereInput = {
    restaurantId: input.restaurantId,
    ...(Object.keys(createdAt).length ? { createdAt } : {}),
    ...(input.locale ? { locale: input.locale } : {}),
    ...(Object.keys(resultWhere).length ? { results: { some: resultWhere } } : {}),
    ...(input.tableCode
      ? {
          tableSession: {
            is: {
              table: {
                is: {
                  code: { equals: input.tableCode, mode: "insensitive" }
                }
              }
            }
          }
        }
      : {})
  };

  return db.aiRecommendationRequest.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: Math.max(1, Math.min(input.limit ?? 10, 50)),
    include: {
      tableSession: {
        select: {
          id: true,
          status: true,
          table: { select: { code: true, label: true } }
        }
      },
      results: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          menuItemIds: true,
          explanation: true,
          createdAt: true,
          feedback: {
            select: {
              id: true,
              status: true,
              reason: true,
              updatedAt: true
            }
          }
        }
      }
    }
  });
}

export async function findRecommendationResultFeedbackScope(resultId: string) {
  return db.aiRecommendationResult.findUnique({
    where: { id: resultId },
    select: {
      id: true,
      feedback: {
        select: {
          id: true,
          status: true,
          reason: true,
          updatedAt: true
        }
      },
      request: {
        select: {
          restaurantId: true
        }
      }
    }
  });
}

export async function upsertRecommendationResultFeedback(input: {
  restaurantId: string;
  resultId: string;
  userId: string;
  status: RecommendationFeedbackStatus;
  reason: RecommendationFeedbackReason | null;
}) {
  return db.aiRecommendationResultFeedback.upsert({
    where: { resultId: input.resultId },
    create: {
      restaurantId: input.restaurantId,
      resultId: input.resultId,
      status: input.status,
      reason: input.reason,
      createdByUserId: input.userId
    },
    update: {
      status: input.status,
      reason: input.reason,
      createdByUserId: input.userId
    },
    select: {
      id: true,
      status: true,
      reason: true,
      updatedAt: true
    }
  });
}

export async function summarizeRecommendationFeedbackRecords(input: { restaurantId: string; since: Date }) {
  return Promise.all([
    db.aiRecommendationResultFeedback.groupBy({
      by: ["status"],
      where: {
        restaurantId: input.restaurantId,
        updatedAt: { gte: input.since }
      },
      _count: { _all: true }
    }),
    db.aiRecommendationResultFeedback.groupBy({
      by: ["reason"],
      where: {
        restaurantId: input.restaurantId,
        status: "NOT_USEFUL",
        reason: { not: null },
        updatedAt: { gte: input.since }
      },
      _count: { _all: true }
    })
  ]);
}
