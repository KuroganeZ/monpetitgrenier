-- Registry isolated from ordinary game history. The owner/game checks are
-- performed in the transaction; don't add deletion constraints to old tables.
CREATE TABLE "GriotteParty" (
  "id" TEXT PRIMARY KEY, "ownerId" TEXT NOT NULL, "gameId" TEXT NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL, "roster" JSONB NOT NULL,
  "closedAt" TIMESTAMP(3), "closeReason" TEXT, "playId" TEXT UNIQUE, "finishHash" TEXT,
  CHECK ((("closedAt" IS NULL AND "closeReason" IS NULL AND "playId" IS NULL AND "finishHash" IS NULL)
    OR ("closedAt" IS NOT NULL AND "closeReason" = 'abandoned' AND "playId" IS NULL AND "finishHash" IS NULL)
    OR ("closedAt" IS NOT NULL AND "closeReason" = 'saved' AND "playId" IS NOT NULL AND "finishHash" IS NOT NULL)) IS TRUE)
);
CREATE INDEX "GriotteParty_ownerId_gameId_idx" ON "GriotteParty"("ownerId","gameId");
CREATE UNIQUE INDEX "Griotte_one_live_party" ON "GriotteParty"("ownerId","gameId") WHERE "closedAt" IS NULL;
CREATE TABLE "GriottePhysicalEvent" (
  "id" TEXT PRIMARY KEY, "partyId" TEXT NOT NULL REFERENCES "GriotteParty"("id") ON DELETE RESTRICT,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('eclipse','root','eternal')),
  "turn" INTEGER NOT NULL CHECK ("turn" BETWEEN 1 AND 1000),
  "actorSeat" INTEGER NOT NULL CHECK ("actorSeat" BETWEEN 1 AND 12),
  "ordinal" INTEGER NOT NULL CHECK ("ordinal" BETWEEN 1 AND 1000),
  "dieOrdinal" INTEGER NOT NULL CHECK (("kind"='eclipse' AND "dieOrdinal" BETWEEN 1 AND 1000) OR ("kind"<>'eclipse' AND "dieOrdinal"=0)),
  "resolvedAt" TIMESTAMP(3), "resolutionRevision" INTEGER,
  CHECK ((("resolvedAt" IS NULL AND "resolutionRevision" IS NULL) OR ("resolvedAt" IS NOT NULL AND "resolutionRevision" BETWEEN 1 AND 150)) IS TRUE)
);
CREATE UNIQUE INDEX "Griotte_event_coordinate_key" ON "GriottePhysicalEvent"("partyId","kind","turn","actorSeat","ordinal","dieOrdinal");
ALTER TABLE "GriotteCase" ADD COLUMN "physicalEventId" TEXT;
CREATE UNIQUE INDEX "GriotteCase_physicalEventId_key" ON "GriotteCase"("physicalEventId");
ALTER TABLE "GriotteCase" ADD CONSTRAINT "GriotteCase_physicalEventId_fkey" FOREIGN KEY ("physicalEventId") REFERENCES "GriottePhysicalEvent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
