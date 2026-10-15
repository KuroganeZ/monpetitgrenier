-- « J'y ai déjà joué » sans date (cf. Game.playedBefore dans schema.prisma).
-- Valeur par défaut false : aucun jeu existant ne change d'état.
ALTER TABLE "Game" ADD COLUMN "playedBefore" BOOLEAN NOT NULL DEFAULT false;
