ALTER TABLE "GriotteSafeSession" ADD COLUMN "editorialSha" TEXT,
ADD COLUMN "registrationProof" TEXT, ADD COLUMN "stateProof" TEXT;
CREATE TABLE "GriotteSafeAuthority" (
    "digest" TEXT NOT NULL, "ownerId" TEXT NOT NULL, "gameId" TEXT NOT NULL,
    "edition" TEXT NOT NULL, "authority" JSONB NOT NULL, "pack" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GriotteSafeAuthority_pkey" PRIMARY KEY ("digest"),
    CONSTRAINT "GriotteSafeAuthority_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "GriotteSafeAuthority_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "GriotteSafeAuthority_ownerId_gameId_edition_idx" ON "GriotteSafeAuthority"("ownerId","gameId","edition");
