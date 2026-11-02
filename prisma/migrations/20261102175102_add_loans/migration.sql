-- CreateTable
CREATE TABLE "Loan" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "lentAt" TIMESTAMP(3) NOT NULL,
    "returnedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Loan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Loan_gameId_idx" ON "Loan"("gameId");

-- CreateIndex
CREATE INDEX "Loan_playerId_idx" ON "Loan"("playerId");

-- AddForeignKey
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Un seul prêt EN COURS par jeu (écrit à la main).
--
-- Prisma ne modélise pas les index partiels : on le pose en SQL brut. Un
-- jeu peut avoir plusieurs prêts rendus (l'historique), mais une seule
-- ligne avec returnedAt NULL. lendGame (src/server/loans.ts) attrape la
-- violation pour afficher « déjà prêté » au lieu d'une erreur brute.
--
-- Vérifié avec `prisma migrate diff` : Prisma 6 ne propose pas de le
-- supprimer dans les migrations suivantes, bien qu'absent du schéma.
CREATE UNIQUE INDEX "Loan_one_active_per_game" ON "Loan"("gameId") WHERE "returnedAt" IS NULL;
