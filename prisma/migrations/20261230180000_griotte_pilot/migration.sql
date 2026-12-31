-- Isolé : aucune modification des tables historiques.
CREATE TABLE "GriotteCase" (
  "id" TEXT PRIMARY KEY, "ownerId" TEXT NOT NULL, "gameId" TEXT NOT NULL,
  "guideRevision" TIMESTAMP(3) NOT NULL, "ruleVersion" TEXT NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 0 CHECK ("revision" >= 0),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "GriotteCase_ownerId_createdAt_idx" ON "GriotteCase"("ownerId", "createdAt");
CREATE TABLE "GriotteCaseEvent" (
  "caseId" TEXT NOT NULL REFERENCES "GriotteCase"("id") ON DELETE CASCADE,
  "revision" INTEGER NOT NULL CHECK ("revision" > 0),
  "payload" JSONB NOT NULL,
  PRIMARY KEY ("caseId", "revision")
);
