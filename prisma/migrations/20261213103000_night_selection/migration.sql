-- Les soirées existantes restent sans choix explicite. Retirer la
-- proposition remet la soirée au vote sans supprimer les autres jeux.
ALTER TABLE "Night" ADD COLUMN "chosenProposalId" TEXT;
CREATE INDEX "Night_chosenProposalId_idx" ON "Night"("chosenProposalId");
ALTER TABLE "Night" ADD CONSTRAINT "Night_chosenProposalId_fkey"
    FOREIGN KEY ("chosenProposalId") REFERENCES "NightGame"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
