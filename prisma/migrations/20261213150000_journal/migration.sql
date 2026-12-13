-- Un titre saisi uniquement au journal reste indisponible pour les sélections
-- de boîtes (partedAt IS NULL). Les anciennes parties ne changent pas.
ALTER TABLE "Game" ADD COLUMN "journalKey" TEXT;
CREATE UNIQUE INDEX "Game_journalKey_key" ON "Game"("journalKey");
ALTER TABLE "Game" ADD CONSTRAINT "Game_journal_unavailable"
  CHECK ("journalKey" IS NULL OR "partedAt" IS NOT NULL);
ALTER TABLE "Play" ADD COLUMN "memory" TEXT;
