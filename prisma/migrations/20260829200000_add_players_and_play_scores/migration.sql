-- Carnet d'amis + scores de partie + sens de victoire par jeu.
--
-- Entièrement ADDITIF : un nouveau type, deux nouvelles tables, deux
-- colonnes nullables ou à défaut. Aucune donnée existante n'est lue,
-- réécrite ou déplacée. Le conteneur ne peut pas échouer au boot dessus.
--
-- Ce qui n'est PAS fait ici, volontairement : déplacer les scores de
-- NightGamePlayerScore vers PlayScore. Les deux coexistent le temps que
-- la nouvelle saisie fasse ses preuves ; une bascule prématurée casserait
-- l'historique des soirées déjà notées.

-- 1. Sens de victoire. Sur le JEU : c'est une règle du jeu, pas une
--    décision du soir. HIGHEST par défaut, ce qui décrit la très grande
--    majorité des jeux d'une collection.
CREATE TYPE "ScoreDirection" AS ENUM ('HIGHEST', 'LOWEST', 'COOP');

ALTER TABLE "Game"
  ADD COLUMN "scoreDirection" "ScoreDirection" NOT NULL DEFAULT 'HIGHEST';

-- 2. Le carnet d'amis. Pas des comptes : des prénoms que le propriétaire
--    tient lui-même. L'unicité porte sur nameKey (normalisé) et non sur
--    name, sinon « Marc » et « marc » deviennent deux amis distincts.
CREATE TABLE "Player" (
  "id"        TEXT NOT NULL,
  "name"      TEXT NOT NULL,
  "nameKey"   TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Player_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Player_nameKey_key" ON "Player"("nameKey");

-- 3. Scores rattachés à une partie du journal (Play), et pas à une soirée :
--    une partie du mardi soir n'avait nulle part où ranger les siens.
CREATE TABLE "PlayScore" (
  "id"       TEXT NOT NULL,
  "playId"   TEXT NOT NULL,
  "playerId" TEXT NOT NULL,
  "score"    INTEGER,
  "won"      BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "PlayScore_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PlayScore_playId_playerId_key" ON "PlayScore"("playId", "playerId");
CREATE INDEX "PlayScore_playerId_idx" ON "PlayScore"("playerId");

ALTER TABLE "PlayScore"
  ADD CONSTRAINT "PlayScore_playId_fkey"
  FOREIGN KEY ("playId") REFERENCES "Play"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PlayScore"
  ADD CONSTRAINT "PlayScore_playerId_fkey"
  FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 4. Rattachement optionnel d'un invité au carnet. SetNull : retirer
--    quelqu'un du carnet ne doit pas effacer sa présence à une soirée
--    passée — la soirée a bien eu lieu, avec lui.
ALTER TABLE "Participant" ADD COLUMN "playerId" TEXT;

CREATE INDEX "Participant_playerId_idx" ON "Participant"("playerId");

ALTER TABLE "Participant"
  ADD CONSTRAINT "Participant_playerId_fkey"
  FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE SET NULL ON UPDATE CASCADE;
