-- Score et résumé d'une partie : gagnant, score chiffré, note 1-5, commentaire.
-- Tous nullables : l'owner remplit progressivement après "Marquer joué".
-- Sera saisi via le bouton "Noter la partie" sur les NightGame avec wasPlayed=true.

ALTER TABLE "NightGame" ADD COLUMN "winnerParticipantId" TEXT;
ALTER TABLE "NightGame" ADD COLUMN "winnerScore" INTEGER;
ALTER TABLE "NightGame" ADD COLUMN "rating" INTEGER;
ALTER TABLE "NightGame" ADD COLUMN "playNote" TEXT;

-- SetNull : si l'invité disparaît (cascade depuis Night), on garde le résumé
-- de la partie mais on perd le lien vers le gagnant. Le rating/score/note
-- restent consultables pour l'historique.
ALTER TABLE "NightGame"
  ADD CONSTRAINT "NightGame_winnerParticipantId_fkey"
  FOREIGN KEY ("winnerParticipantId")
  REFERENCES "Participant"("id")
  ON DELETE SET NULL
  ON UPDATE CASCADE;

CREATE INDEX "NightGame_winnerParticipantId_idx"
  ON "NightGame"("winnerParticipantId");
