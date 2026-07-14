-- Champs logistiques de la fiche jeu (V2 fiche-outil) :
-- temps d'installation, temps d'explication, rangement.
-- Colonnes nullables : additif, aucun risque au boot.
ALTER TABLE "Game" ADD COLUMN "setupMinutes" INTEGER;
ALTER TABLE "Game" ADD COLUMN "explainMinutes" INTEGER;
ALTER TABLE "Game" ADD COLUMN "storageLocation" TEXT;
