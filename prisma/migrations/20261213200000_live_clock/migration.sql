-- Les parties antérieures restent sans durée ni compteur de manches.
ALTER TABLE "Play" ADD COLUMN "durationSeconds" INTEGER, ADD COLUMN "roundCount" INTEGER;
