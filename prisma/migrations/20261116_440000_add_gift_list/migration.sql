-- AlterTable
ALTER TABLE "User" ADD COLUMN     "giftListCode" TEXT;

-- CreateTable
CREATE TABLE "GiftReservation" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "cookieId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GiftReservation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_giftListCode_key" ON "User"("giftListCode");

-- CreateIndex
CREATE UNIQUE INDEX "GiftReservation_gameId_key" ON "GiftReservation"("gameId");

-- CreateIndex
CREATE INDEX "GiftReservation_cookieId_idx" ON "GiftReservation"("cookieId");

-- AddForeignKey
ALTER TABLE "GiftReservation" ADD CONSTRAINT "GiftReservation_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;
