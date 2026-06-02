import { RecommendationFeedbackReason, RecommendationFeedbackStatus } from "@prisma/client";
import type { Actor } from "@/lib/permissions";
import { assertActorCanAccessRestaurant } from "@/server/auth/guards";
import {
  findRecommendationResultFeedbackScope,
  summarizeRecommendationFeedbackRecords,
  upsertRecommendationResultFeedback
} from "@/server/repositories/recommendation.repository";
import type {
  RecommendationFeedbackFilterStatusInput,
  RecommendationFeedbackReasonInput,
  RecommendationFeedbackStatusInput,
  RecommendationResultFeedbackInput
} from "@/server/schemas/recommendation.schema";
import { writeAuditLog } from "@/server/services/audit.service";
import { DomainError } from "@/server/services/order.service";

const feedbackSummaryWindows = [7, 30] as const;
const millisecondsPerDay = 24 * 60 * 60 * 1000;

const statusToDb = {
  useful: RecommendationFeedbackStatus.USEFUL,
  not_useful: RecommendationFeedbackStatus.NOT_USEFUL
} satisfies Record<RecommendationFeedbackStatusInput, RecommendationFeedbackStatus>;

const statusToApi = {
  [RecommendationFeedbackStatus.USEFUL]: "useful",
  [RecommendationFeedbackStatus.NOT_USEFUL]: "not_useful"
} satisfies Record<RecommendationFeedbackStatus, RecommendationFeedbackStatusInput>;

const reasonToDb = {
  over_budget: RecommendationFeedbackReason.OVER_BUDGET,
  missed_restriction: RecommendationFeedbackReason.MISSED_RESTRICTION,
  too_spicy: RecommendationFeedbackReason.TOO_SPICY,
  not_enough_food: RecommendationFeedbackReason.NOT_ENOUGH_FOOD,
  bad_combo: RecommendationFeedbackReason.BAD_COMBO,
  item_unavailable_now: RecommendationFeedbackReason.ITEM_UNAVAILABLE_NOW
} satisfies Record<RecommendationFeedbackReasonInput, RecommendationFeedbackReason>;

const reasonToApi = {
  [RecommendationFeedbackReason.OVER_BUDGET]: "over_budget",
  [RecommendationFeedbackReason.MISSED_RESTRICTION]: "missed_restriction",
  [RecommendationFeedbackReason.TOO_SPICY]: "too_spicy",
  [RecommendationFeedbackReason.NOT_ENOUGH_FOOD]: "not_enough_food",
  [RecommendationFeedbackReason.BAD_COMBO]: "bad_combo",
  [RecommendationFeedbackReason.ITEM_UNAVAILABLE_NOW]: "item_unavailable_now"
} satisfies Record<RecommendationFeedbackReason, RecommendationFeedbackReasonInput>;

export const recommendationFeedbackReasonCodes = Object.keys(reasonToDb) as RecommendationFeedbackReasonInput[];

const recommendationFeedbackActionCatalog = {
  over_budget: {
    actionCode: "add_lower_price_combo",
    title: "Add lower-price combinations",
    description: "Review recommended sets and add cheaper one- or two-person combinations that still include real available dishes."
  },
  missed_restriction: {
    actionCode: "review_structured_tag_coverage",
    title: "Check restriction tag coverage",
    description: "Review dietary tags and allergens on recommended dishes, especially pork, cilantro, garlic, onion, shellfish, and spice tags."
  },
  too_spicy: {
    actionCode: "review_spice_levels",
    title: "Review spice levels",
    description: "Check spiceLevel values and spicy tags on dishes that appear in not-too-spicy recommendations."
  },
  not_enough_food: {
    actionCode: "review_portion_fit",
    title: "Review portion fit",
    description: "Check whether plans for the requested party size include enough dishes or sharing items."
  },
  bad_combo: {
    actionCode: "review_combo_rules",
    title: "Review combo rules",
    description: "Check whether recommended dishes work together by style, course balance, and sharing suitability."
  },
  item_unavailable_now: {
    actionCode: "tighten_availability_updates",
    title: "Tighten availability updates",
    description: "Check sold-out update workflow so temporary unavailable dishes are removed before recommendations run."
  }
} satisfies Record<RecommendationFeedbackReasonInput, { actionCode: string; title: string; description: string }>;

type FeedbackRecord = {
  id: string;
  status: RecommendationFeedbackStatus;
  reason: RecommendationFeedbackReason | null;
  updatedAt: Date;
};

export function recommendationFeedbackToApi(feedback: FeedbackRecord | null) {
  if (!feedback) return null;
  return {
    id: feedback.id,
    status: statusToApi[feedback.status],
    reason: feedback.reason ? reasonToApi[feedback.reason] : null,
    updatedAt: feedback.updatedAt.toISOString()
  };
}

export function recommendationFeedbackStatusToDb(status: RecommendationFeedbackStatusInput): RecommendationFeedbackStatus {
  return statusToDb[status];
}

export function recommendationFeedbackReasonToDb(reason: RecommendationFeedbackReasonInput): RecommendationFeedbackReason {
  return reasonToDb[reason];
}

export function recommendationFeedbackReasonToApi(reason: RecommendationFeedbackReason): RecommendationFeedbackReasonInput {
  return reasonToApi[reason];
}

export function recommendationFeedbackFilterStatusToDb(status: RecommendationFeedbackFilterStatusInput) {
  return status === "none" ? "NONE" : statusToDb[status];
}

export async function setRecommendationResultFeedback(input: {
  resultId: string;
  actor: Actor;
  feedback: RecommendationResultFeedbackInput;
}) {
  const result = await findRecommendationResultFeedbackScope(input.resultId);
  if (!result) throw new DomainError("NOT_FOUND", "Recommendation result not found");
  assertActorCanAccessRestaurant(input.actor, result.request.restaurantId);

  const previousFeedback = recommendationFeedbackToApi(result.feedback);
  const nextFeedback = await upsertRecommendationResultFeedback({
    restaurantId: result.request.restaurantId,
    resultId: result.id,
    userId: input.actor.id,
    status: recommendationFeedbackStatusToDb(input.feedback.status),
    reason: input.feedback.status === "not_useful" ? recommendationFeedbackReasonToDb(input.feedback.reason!) : null
  });
  const feedback = recommendationFeedbackToApi(nextFeedback);

  await writeAuditLog({
    restaurantId: result.request.restaurantId,
    userId: input.actor.id,
    action: "recommendation_result.feedback",
    entityType: "AiRecommendationResultFeedback",
    entityId: nextFeedback.id,
    metadata: {
      kind: "recommendation_result_feedback",
      resultId: result.id,
      before: previousFeedback,
      after: feedback
    }
  });

  return feedback;
}

export async function getRecommendationFeedbackSummary(input: { restaurantId: string }) {
  const now = Date.now();
  const windows = await Promise.all(
    feedbackSummaryWindows.map(async (windowDays) => {
      const since = new Date(now - windowDays * millisecondsPerDay);
      const [statusCounts, reasonCounts] = await summarizeRecommendationFeedbackRecords({
        restaurantId: input.restaurantId,
        since
      });
      const usefulCount = statusCounts.find((row) => row.status === RecommendationFeedbackStatus.USEFUL)?._count._all ?? 0;
      const notUsefulCount = statusCounts.find((row) => row.status === RecommendationFeedbackStatus.NOT_USEFUL)?._count._all ?? 0;
      return {
        windowDays,
        since: since.toISOString(),
        totalFeedbackCount: usefulCount + notUsefulCount,
        usefulCount,
        notUsefulCount,
        negativeReasons: recommendationFeedbackReasonCodes.map((reason) => ({
          reason,
          count: reasonCounts.find((row) => row.reason && recommendationFeedbackReasonToApi(row.reason) === reason)?._count._all ?? 0
        })),
        actionSuggestions: recommendationFeedbackReasonCodes
          .map((reason) => ({
            reason,
            count: reasonCounts.find((row) => row.reason && recommendationFeedbackReasonToApi(row.reason) === reason)?._count._all ?? 0
          }))
          .filter((entry) => entry.count > 0)
          .sort((left, right) => right.count - left.count)
          .map((entry) => ({
            ...entry,
            ...recommendationFeedbackActionCatalog[entry.reason],
            sharePercent: notUsefulCount > 0 ? Math.round((entry.count / notUsefulCount) * 100) : 0,
            priority: entry.count >= 2 || (notUsefulCount > 0 && entry.count / notUsefulCount >= 0.5) ? "high" : "watch"
          }))
      };
    })
  );
  return { windows };
}
