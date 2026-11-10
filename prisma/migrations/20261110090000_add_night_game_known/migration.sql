-- « Qui connaît déjà ? » : un invité signale qu'il connaît les règles
-- d'un jeu proposé. Même forme qu'un vote : une ligne par couple.

-- CreateTable
CREATE TABLE "NightGameKnown" (
    "id" TEXT NOT NULL,
    "nightGameId" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NightGameKnown_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "NightGameKnown_nightGameId_participantId_key" ON "NightGameKnown"("nightGameId", "participantId");

-- AddForeignKey
ALTER TABLE "NightGameKnown" ADD CONSTRAINT "NightGameKnown_nightGameId_fkey" FOREIGN KEY ("nightGameId") REFERENCES "NightGame"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NightGameKnown" ADD CONSTRAINT "NightGameKnown_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "Participant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
