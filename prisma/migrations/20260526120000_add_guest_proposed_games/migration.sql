-- Ajoute le marqueur "proposé par un invité" sur NightGame.
-- Permet à un invité de proposer un jeu de la bibliothèque du owner
-- (devient un NightGame normal, votable par tous les autres invités).
-- La limite "1 jeu proposé par participant" est enforcée côté serveur
-- (pas par un index UNIQUE ici, pour garder la souplesse d'évoluer).

ALTER TABLE "NightGame" ADD COLUMN "proposedByParticipantId" TEXT;

-- SetNull : si l'invité disparaît (cas rare : cascade depuis Night), on
-- garde le NightGame et ses votes mais on perd le lien d'auteur. Mieux
-- que de cascader la suppression du jeu lui-même.
ALTER TABLE "NightGame"
  ADD CONSTRAINT "NightGame_proposedByParticipantId_fkey"
  FOREIGN KEY ("proposedByParticipantId")
  REFERENCES "Participant"("id")
  ON DELETE SET NULL
  ON UPDATE CASCADE;

CREATE INDEX "NightGame_proposedByParticipantId_idx"
  ON "NightGame"("proposedByParticipantId");
