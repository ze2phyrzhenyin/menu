-- CreateTable
CREATE TABLE "MenuPublication" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "checksum" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "gateSummary" JSONB NOT NULL,
    "totalItems" INTEGER NOT NULL,
    "activeItems" INTEGER NOT NULL,
    "publishedByUserId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MenuPublication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MenuPublication_restaurantId_version_key" ON "MenuPublication"("restaurantId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "MenuPublication_restaurantId_checksum_key" ON "MenuPublication"("restaurantId", "checksum");

-- CreateIndex
CREATE INDEX "MenuPublication_restaurantId_createdAt_idx" ON "MenuPublication"("restaurantId", "createdAt");

-- CreateIndex
CREATE INDEX "MenuPublication_publishedByUserId_idx" ON "MenuPublication"("publishedByUserId");

-- AddForeignKey
ALTER TABLE "MenuPublication" ADD CONSTRAINT "MenuPublication_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuPublication" ADD CONSTRAINT "MenuPublication_publishedByUserId_fkey" FOREIGN KEY ("publishedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
