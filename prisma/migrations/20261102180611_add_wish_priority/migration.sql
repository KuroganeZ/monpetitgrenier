-- CreateEnum
CREATE TYPE "WishPriority" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- AlterTable
ALTER TABLE "PersonalGameNote" ADD COLUMN     "wishPriority" "WishPriority";
