-- Journal de parties (Play) : découple l'historique de jeu du seul
-- circuit « soirée ». Une partie de soirée reste tracée par
-- NightGame.wasPlayed ; ce modèle ajoute les parties du quotidien et
-- devient la source de vérité des stats (fréquence, dormance, coût/partie).

-- CreateEnum
CREATE TYPE "PlayContext" AS ENUM ('SOLO', 'MAISON', 'SOIREE', 'EXTERIEUR');

-- CreateTable
CREATE TABLE "Play" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "playedAt" TIMESTAMP(3) NOT NULL,
    "playersCount" INTEGER,
    "context" "PlayContext" NOT NULL DEFAULT 'MAISON',
    "nightId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Play_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Play_gameId_playedAt_idx" ON "Play"("gameId", "playedAt");

-- CreateIndex
CREATE INDEX "Play_nightId_idx" ON "Play"("nightId");

-- AddForeignKey
ALTER TABLE "Play" ADD CONSTRAINT "Play_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Play" ADD CONSTRAINT "Play_nightId_fkey" FOREIGN KEY ("nightId") REFERENCES "Night"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill : une partie (Play) par jeu déjà marqué joué dans une soirée,
-- datée du jour de la soirée, contexte SOIREE, rattachée à la soirée.
-- Idempotence : le WHERE NOT EXISTS évite les doublons si la migration
-- était rejouée manuellement (migrate deploy ne rejoue pas, mais on reste
-- prudent car ce bloc n'est pas un simple DDL).
INSERT INTO "Play" ("id", "gameId", "playedAt", "context", "nightId", "createdAt")
SELECT gen_random_uuid()::text, ng."gameId", n."date", 'SOIREE', n."id", CURRENT_TIMESTAMP
FROM "NightGame" ng
JOIN "Night" n ON n."id" = ng."nightId"
WHERE ng."wasPlayed" = true
  AND NOT EXISTS (
    SELECT 1 FROM "Play" p
    WHERE p."nightId" = ng."nightId" AND p."gameId" = ng."gameId"
  );
