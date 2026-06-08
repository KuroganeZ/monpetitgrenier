-- Invariants métier au niveau base (défense en profondeur).
--
-- Prisma ne modélise pas les contraintes CHECK → on les pose en SQL brut.
-- On n'ajoute QUE des invariants déjà garantis par tous les chemins
-- d'écriture (formulaire Zod ET import BGG) :
--   - maxPlayers >= minPlayers : garanti par le refine du form ET par le
--     clamp du parser BGG (parseDetailsXml).
--   - rating dans [1,5] (ou NULL) : seules valeurs possibles via l'UI étoiles
--     (note perso d'un jeu et note d'une partie).
--
-- Volontairement PAS contraints : minPlayers, durationMin/Max, complexity —
-- l'import BGG peut légitimement produire 0/petites valeurs hors bornes form.
--
-- NOT VALID : la contrainte est enforcée sur toute écriture FUTURE sans
-- scanner ni rejeter les lignes existantes. Objectif = empêcher les mauvaises
-- écritures à venir, sans aucun risque d'échec de migration sur l'historique.
-- (On pourra exécuter VALIDATE CONSTRAINT plus tard si on veut vérifier le
-- passé une fois confirmé propre.)

ALTER TABLE "Game"
  ADD CONSTRAINT "Game_maxPlayers_gte_minPlayers"
  CHECK ("maxPlayers" >= "minPlayers") NOT VALID;

ALTER TABLE "PersonalGameNote"
  ADD CONSTRAINT "PersonalGameNote_rating_range"
  CHECK ("rating" IS NULL OR ("rating" BETWEEN 1 AND 5)) NOT VALID;

ALTER TABLE "NightGame"
  ADD CONSTRAINT "NightGame_rating_range"
  CHECK ("rating" IS NULL OR ("rating" BETWEEN 1 AND 5)) NOT VALID;
