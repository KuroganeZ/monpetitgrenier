-- Prix d'achat perso (en centimes) sur PersonalGameNote : alimente le
-- coût par partie de la fiche jeu. Sur la note perso et non sur Game,
-- pour survivre à un réimport BGG.
-- Colonne nullable : additif, aucun risque au boot.
ALTER TABLE "PersonalGameNote" ADD COLUMN "priceCents" INTEGER;
