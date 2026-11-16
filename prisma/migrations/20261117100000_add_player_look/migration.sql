-- Le jeton d'un ami : son dé (1 à 20) et sa couleur, choisis par le
-- propriétaire. Null = pas encore choisi (dé tiré du prénom, jeton neutre).
ALTER TABLE "Player" ADD COLUMN "avatarDie" INTEGER;
ALTER TABLE "Player" ADD COLUMN "avatarColor" TEXT;

-- Un dé parmi les 20 de la planche.
ALTER TABLE "Player" ADD CONSTRAINT "Player_avatarDie_range"
  CHECK ("avatarDie" IS NULL OR ("avatarDie" BETWEEN 1 AND 20));

-- Les amis déjà au carnet reçoivent chacun un jeton différent, dans
-- l'ordre de leur arrivée : la couleur tourne sur 6, le dé avance de 7 en
-- 7 sur 20. Les couples (dé, couleur) ne se répètent qu'au bout de 60
-- amis : au-delà, les suivants restent sans jeton (à choisir sur leur
-- fiche), pour ne jamais buter sur l'index unique. Même règle que nextFreeLook (src/lib/player-look.ts) pour les
-- suivants, à ceci près que celle-ci regarde ce qui est déjà pris.
WITH numbered AS (
  SELECT "id", (ROW_NUMBER() OVER (ORDER BY "createdAt", "id") - 1) AS i
  FROM "Player"
)
UPDATE "Player" p
SET
  "avatarDie" = ((n.i * 7) % 20) + 1,
  "avatarColor" = (ARRAY['moutarde', 'ardoise', 'prune', 'tomate', 'sapin', 'sable'])[(n.i % 6) + 1]
FROM numbered n
WHERE p."id" = n."id" AND n.i < 60;

-- Deux amis n'ont jamais le même jeton.
CREATE UNIQUE INDEX "Player_avatar_look_key" ON "Player"("avatarDie", "avatarColor");
