-- Add local device trust and suspicious-login review metadata.
-- This stores only coarse labels and hashed fingerprints already present on AuthSession.
ALTER TABLE "AuthSession" ADD COLUMN "trustStatus" TEXT NOT NULL DEFAULT 'untrusted';
ALTER TABLE "AuthSession" ADD COLUMN "riskLevel" TEXT NOT NULL DEFAULT 'low';
ALTER TABLE "AuthSession" ADD COLUMN "riskReason" TEXT;
ALTER TABLE "AuthSession" ADD COLUMN "trustedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "AuthSession_userId_trustStatus_idx" ON "AuthSession"("userId", "trustStatus");

-- CreateIndex
CREATE INDEX "AuthSession_userId_riskLevel_idx" ON "AuthSession"("userId", "riskLevel");
