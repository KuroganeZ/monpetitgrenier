-- Aide de jeu par jeu : contenu structuré stocké en JSONB, validé côté app
-- par playerAidSchema (Zod). 1:1 avec Game (cascade à la suppression du jeu).
CREATE TABLE "PlayerAid" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PlayerAid_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PlayerAid_gameId_key" ON "PlayerAid"("gameId");

ALTER TABLE "PlayerAid"
    ADD CONSTRAINT "PlayerAid_gameId_fkey"
    FOREIGN KEY ("gameId") REFERENCES "Game"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
