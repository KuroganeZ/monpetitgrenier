-- Note perso en demi-étoiles : 4,5 / 5 devient possible.
--
-- PersonalGameNote.rating passe de 1..5 (étoiles) à 1..10 (demi-étoiles) :
-- 9 = 4,5 étoiles, 10 = 5 étoiles. Même colonne entière, pas de flottant.
--
-- Les notes existantes sont multipliées par 2 : 4 étoiles restent 4
-- étoiles (8), aucune n'est perdue.
--
-- La contrainte CHECK suit (NOT VALID, comme à l'origine dans
-- 20260608130000_add_db_invariants : appliquée aux écritures futures,
-- sans risque d'échec sur l'historique).
--
-- La note de partie des soirées (NightGame.rating) ne change pas.

ALTER TABLE "PersonalGameNote"
  DROP CONSTRAINT IF EXISTS "PersonalGameNote_rating_range";

UPDATE "PersonalGameNote" SET "rating" = "rating" * 2 WHERE "rating" IS NOT NULL;

ALTER TABLE "PersonalGameNote"
  ADD CONSTRAINT "PersonalGameNote_rating_range"
  CHECK ("rating" IS NULL OR ("rating" BETWEEN 1 AND 10)) NOT VALID;
