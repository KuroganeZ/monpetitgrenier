-- Ajoute une colonne pour la vignette réduite (BGG <thumbnail>), utilisée
-- dans les vues listes/grilles/tables. Nullable : les jeux existants et les
-- jeux créés manuellement retombent sur imageUrl côté composants.
ALTER TABLE "Game" ADD COLUMN "thumbnailUrl" TEXT;
