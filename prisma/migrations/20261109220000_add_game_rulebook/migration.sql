-- CreateTable
CREATE TABLE "GameRulebook" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "storedName" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GameRulebook_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GameRulebook_storedName_key" ON "GameRulebook"("storedName");

-- CreateIndex
CREATE INDEX "GameRulebook_gameId_idx" ON "GameRulebook"("gameId");

-- AddForeignKey
ALTER TABLE "GameRulebook" ADD CONSTRAINT "GameRulebook_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

