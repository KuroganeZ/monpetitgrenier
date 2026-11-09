-- AlterTable
ALTER TABLE "Night" ADD COLUMN     "datePending" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "NightDateOption" (
    "id" TEXT NOT NULL,
    "nightId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NightDateOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NightDateVote" (
    "id" TEXT NOT NULL,
    "optionId" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "answer" "Rsvp" NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NightDateVote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "NightDateOption_nightId_date_key" ON "NightDateOption"("nightId", "date");

-- CreateIndex
CREATE INDEX "NightDateVote_participantId_idx" ON "NightDateVote"("participantId");

-- CreateIndex
CREATE UNIQUE INDEX "NightDateVote_optionId_participantId_key" ON "NightDateVote"("optionId", "participantId");

-- AddForeignKey
ALTER TABLE "NightDateOption" ADD CONSTRAINT "NightDateOption_nightId_fkey" FOREIGN KEY ("nightId") REFERENCES "Night"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NightDateVote" ADD CONSTRAINT "NightDateVote_optionId_fkey" FOREIGN KEY ("optionId") REFERENCES "NightDateOption"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NightDateVote" ADD CONSTRAINT "NightDateVote_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "Participant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

