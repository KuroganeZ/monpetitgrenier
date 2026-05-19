/*
  Warnings:

  - You are about to drop the column `typeId` on the `Game` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "Game" DROP CONSTRAINT "Game_typeId_fkey";

-- AlterTable
ALTER TABLE "Game" DROP COLUMN "typeId";

-- CreateTable
CREATE TABLE "_GameToGameType" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_GameToGameType_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_GameToGameType_B_index" ON "_GameToGameType"("B");

-- AddForeignKey
ALTER TABLE "_GameToGameType" ADD CONSTRAINT "_GameToGameType_A_fkey" FOREIGN KEY ("A") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_GameToGameType" ADD CONSTRAINT "_GameToGameType_B_fkey" FOREIGN KEY ("B") REFERENCES "GameType"("id") ON DELETE CASCADE ON UPDATE CASCADE;
