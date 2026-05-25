-- AlterTable
-- Ajoute une self-relation 1:N sur Game pour modéliser les extensions :
--   - parentGameId pointe vers le Game "de base" si ce Game est une extension
--   - profondeur limitée à 1 niveau côté serveur (pas d'extension d'extension)
--   - ON DELETE SET NULL : suppression du jeu de base = extensions orphelines
ALTER TABLE "Game" ADD COLUMN     "parentGameId" TEXT;

-- AddForeignKey
ALTER TABLE "Game" ADD CONSTRAINT "Game_parentGameId_fkey" FOREIGN KEY ("parentGameId") REFERENCES "Game"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateIndex
-- Pour accélérer les requêtes "liste des extensions de ce jeu de base".
CREATE INDEX "Game_parentGameId_idx" ON "Game"("parentGameId");
