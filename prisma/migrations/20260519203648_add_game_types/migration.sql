-- AlterTable
ALTER TABLE "Game" ADD COLUMN     "typeId" TEXT;

-- CreateTable
CREATE TABLE "GameType" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameType_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GameType_name_key" ON "GameType"("name");

-- AddForeignKey
ALTER TABLE "Game" ADD CONSTRAINT "Game_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "GameType"("id") ON DELETE SET NULL ON UPDATE CASCADE;
