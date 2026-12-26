-- Les notes personnelles sont déjà sur 10 : changer seulement le type,
-- sans multiplier ni arrondir les valeurs présentes. Les demi-points
-- sont exactement représentables en double précision.
-- Toute valeur historique hors bornes bloque la migration et l'annule.
BEGIN;

ALTER TABLE "PersonalGameNote"
  DROP CONSTRAINT "PersonalGameNote_rating_range";

ALTER TABLE "PersonalGameNote"
  ALTER COLUMN "rating" TYPE DOUBLE PRECISION USING "rating"::DOUBLE PRECISION;

ALTER TABLE "PersonalGameNote"
  ADD CONSTRAINT "PersonalGameNote_rating_range"
  CHECK ("rating" IS NULL OR (
    "rating" BETWEEN 1 AND 10 AND "rating" * 2 = trunc("rating" * 2)
  ));

COMMIT;
