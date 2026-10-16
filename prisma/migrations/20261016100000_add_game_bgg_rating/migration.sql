-- Note moyenne BGG (cf. Game.bggRating dans schema.prisma).
-- Colonne nullable : additif, aucun risque au boot.
ALTER TABLE "Game" ADD COLUMN "bggRating" DOUBLE PRECISION;
