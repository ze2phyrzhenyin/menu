-- Add session device metadata without storing raw user agents or IP addresses.
ALTER TABLE "AuthSession" ADD COLUMN "userAgentHash" TEXT;
ALTER TABLE "AuthSession" ADD COLUMN "ipHash" TEXT;
ALTER TABLE "AuthSession" ADD COLUMN "deviceLabel" TEXT;
ALTER TABLE "AuthSession" ADD COLUMN "lastSeenAt" TIMESTAMP(3);
ALTER TABLE "AuthSession" ADD COLUMN "revokedReason" TEXT;

-- Protect guest order submission from duplicate clicks and network retries.
ALTER TABLE "Order" ADD COLUMN "clientRequestId" TEXT;

-- CreateIndex
CREATE INDEX "AuthSession_userId_revokedAt_idx" ON "AuthSession"("userId", "revokedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Order_tableSessionId_clientRequestId_key" ON "Order"("tableSessionId", "clientRequestId");
