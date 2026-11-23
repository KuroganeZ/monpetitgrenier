-- Guide des règles par jeu : contenu structuré en JSONB, validé côté app
-- par rulesGuideSchema (Zod). 1:1 avec Game (cascade à la suppression du jeu).
CREATE TABLE "RulesGuide" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RulesGuide_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RulesGuide_gameId_key" ON "RulesGuide"("gameId");

ALTER TABLE "RulesGuide"
    ADD CONSTRAINT "RulesGuide_gameId_fkey"
    FOREIGN KEY ("gameId") REFERENCES "Game"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
