-- AlterTable
ALTER TABLE "User" ADD COLUMN     "libraryShareCode" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_libraryShareCode_key" ON "User"("libraryShareCode");

