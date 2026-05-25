-- CreateEnum
CREATE TYPE "GameTypeCategory" AS ENUM ('TYPE', 'MECHANIC', 'STYLE', 'THEME');

-- DropIndex
DROP INDEX "GameType_name_key";

-- AlterTable
-- Les tags existants gardent leur name et passent par défaut en TYPE.
-- L'utilisateur les recatégorisera via /settings, ou utilisera le bouton
-- "Charger les tags par défaut" qui wipe + seed.
ALTER TABLE "GameType" ADD COLUMN     "category" "GameTypeCategory" NOT NULL DEFAULT 'TYPE',
ADD COLUMN     "emoji" TEXT;

-- CreateIndex
-- Unicité composite : un même nom peut exister dans plusieurs catégories
-- (ex: "Party game" en TYPE et en STYLE — sens différents).
CREATE UNIQUE INDEX "GameType_name_category_key" ON "GameType"("name", "category");
