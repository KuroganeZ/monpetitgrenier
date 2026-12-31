-- One UUID for each live draft, regardless of optional arbitration.
ALTER TABLE "GriotteParty" ADD COLUMN "linked" BOOLEAN NOT NULL DEFAULT true;
DROP INDEX "Griotte_one_live_party";
CREATE UNIQUE INDEX "Griotte_one_live_party" ON "GriotteParty"("ownerId","gameId") WHERE "closedAt" IS NULL AND "linked" = true;
