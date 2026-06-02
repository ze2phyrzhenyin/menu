-- Persist restaurant confirmation for menu item allergens, dietary tags, and TVA.
-- This does not change menu facts; it records human review state and notes.

CREATE TYPE "ComplianceReviewStatus" AS ENUM ('NEEDS_REVIEW', 'CONFIRMED', 'REJECTED');

CREATE TABLE "MenuItemComplianceReview" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "allergenStatus" "ComplianceReviewStatus" NOT NULL DEFAULT 'NEEDS_REVIEW',
    "dietaryTagStatus" "ComplianceReviewStatus" NOT NULL DEFAULT 'NEEDS_REVIEW',
    "tvaStatus" "ComplianceReviewStatus" NOT NULL DEFAULT 'NEEDS_REVIEW',
    "notes" TEXT,
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MenuItemComplianceReview_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MenuItemComplianceReview_menuItemId_key" ON "MenuItemComplianceReview"("menuItemId");
CREATE INDEX "MenuItemComplianceReview_restaurantId_allergenStatus_idx" ON "MenuItemComplianceReview"("restaurantId", "allergenStatus");
CREATE INDEX "MenuItemComplianceReview_restaurantId_dietaryTagStatus_idx" ON "MenuItemComplianceReview"("restaurantId", "dietaryTagStatus");
CREATE INDEX "MenuItemComplianceReview_restaurantId_tvaStatus_idx" ON "MenuItemComplianceReview"("restaurantId", "tvaStatus");
CREATE INDEX "MenuItemComplianceReview_reviewedByUserId_idx" ON "MenuItemComplianceReview"("reviewedByUserId");

ALTER TABLE "MenuItemComplianceReview"
ADD CONSTRAINT "MenuItemComplianceReview_restaurantId_fkey"
FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MenuItemComplianceReview"
ADD CONSTRAINT "MenuItemComplianceReview_menuItemId_fkey"
FOREIGN KEY ("menuItemId") REFERENCES "MenuItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MenuItemComplianceReview"
ADD CONSTRAINT "MenuItemComplianceReview_reviewedByUserId_fkey"
FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
