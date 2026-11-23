-- AlterTable
ALTER TABLE "Game" ADD COLUMN     "bestPlayers" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
