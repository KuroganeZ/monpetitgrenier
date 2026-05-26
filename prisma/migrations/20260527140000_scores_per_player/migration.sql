-- Refactor : passer d'un winnerScore unique sur NightGame à une table
-- NightGamePlayerScore qui permet de saisir les points de tous les joueurs.
--
-- Risque maîtrisé : la feature winnerScore a été déployée le 27/05 et
-- cette migration est appliquée le même jour. Si des données ont été
-- saisies entre temps, elles sont perdues (le user a accepté ce risque
-- vu le timing serré).

-- Crée la nouvelle table de jonction (participant × partie → score).
CREATE TABLE "NightGamePlayerScore" (
  "id"            TEXT NOT NULL,
  "nightGameId"   TEXT NOT NULL,
  "participantId" TEXT NOT NULL,
  "score"         INTEGER NOT NULL,
  CONSTRAINT "NightGamePlayerScore_pkey" PRIMARY KEY ("id")
);

-- Une seule entrée par participant pour une partie donnée.
CREATE UNIQUE INDEX "NightGamePlayerScore_nightGameId_participantId_key"
  ON "NightGamePlayerScore"("nightGameId", "participantId");

CREATE INDEX "NightGamePlayerScore_nightGameId_idx"
  ON "NightGamePlayerScore"("nightGameId");
CREATE INDEX "NightGamePlayerScore_participantId_idx"
  ON "NightGamePlayerScore"("participantId");

-- Cascade des 2 côtés : si la partie disparaît, les scores aussi ; si
-- le participant disparaît, son score perd son sens (vs winnerParticipantId
-- qui est SetNull pour préserver le résumé global de la partie).
ALTER TABLE "NightGamePlayerScore"
  ADD CONSTRAINT "NightGamePlayerScore_nightGameId_fkey"
  FOREIGN KEY ("nightGameId") REFERENCES "NightGame"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "NightGamePlayerScore"
  ADD CONSTRAINT "NightGamePlayerScore_participantId_fkey"
  FOREIGN KEY ("participantId") REFERENCES "Participant"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- Drop la colonne winnerScore désormais remplacée par la table dédiée.
ALTER TABLE "NightGame" DROP COLUMN "winnerScore";
