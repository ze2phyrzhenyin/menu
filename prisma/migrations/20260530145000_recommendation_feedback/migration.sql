-- Persist structured restaurant feedback on recommendation results.
-- Feedback is limited to enum values and does not store guest free text.

CREATE TYPE "RecommendationFeedbackStatus" AS ENUM ('USEFUL', 'NOT_USEFUL');

CREATE TYPE "RecommendationFeedbackReason" AS ENUM (
    'OVER_BUDGET',
    'MISSED_RESTRICTION',
    'TOO_SPICY',
    'NOT_ENOUGH_FOOD',
    'BAD_COMBO',
    'ITEM_UNAVAILABLE_NOW'
);

CREATE TABLE "AiRecommendationResultFeedback" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "resultId" TEXT NOT NULL,
    "status" "RecommendationFeedbackStatus" NOT NULL,
    "reason" "RecommendationFeedbackReason",
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiRecommendationResultFeedback_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AiRecommendationResultFeedback_resultId_key" ON "AiRecommendationResultFeedback"("resultId");
CREATE INDEX "AiRecommendationResultFeedback_restaurantId_status_reason_idx" ON "AiRecommendationResultFeedback"("restaurantId", "status", "reason");
CREATE INDEX "AiRecommendationResultFeedback_createdByUserId_idx" ON "AiRecommendationResultFeedback"("createdByUserId");

ALTER TABLE "AiRecommendationResultFeedback"
ADD CONSTRAINT "AiRecommendationResultFeedback_restaurantId_fkey"
FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AiRecommendationResultFeedback"
ADD CONSTRAINT "AiRecommendationResultFeedback_resultId_fkey"
FOREIGN KEY ("resultId") REFERENCES "AiRecommendationResult"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AiRecommendationResultFeedback"
ADD CONSTRAINT "AiRecommendationResultFeedback_createdByUserId_fkey"
FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
