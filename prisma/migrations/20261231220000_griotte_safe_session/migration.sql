CREATE TABLE "GriotteSafeSession" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "gameId" TEXT NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 1 CHECK ("revision" >= 1),
  "active" BOOLEAN NOT NULL DEFAULT true,
  "state" JSONB NOT NULL,
  "authority" JSONB NOT NULL,
  "pack" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GriotteSafeSession_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "GriotteSafeSession_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "GriotteSafeSession_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "GriotteSafeSession_ownerId_gameId_active_idx" ON "GriotteSafeSession"("ownerId", "gameId", "active");
