-- AlterTable
-- Ajout d'un compteur agrégé d'ouvertures du lien partageable côté
-- invité. Pas de tracking individuel, juste un total.
ALTER TABLE "Night" ADD COLUMN "linkOpenedCount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
-- Dernière action serveur d'un invité (RSVP, vote, contribution…).
-- Aide l'owner à voir qui est actif récemment.
ALTER TABLE "Participant" ADD COLUMN "lastSeenAt" TIMESTAMP(3);
