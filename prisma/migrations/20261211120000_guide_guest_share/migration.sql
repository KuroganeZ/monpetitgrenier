-- Lien invité de la première partie d'un guide (/g/[code]) : indépendant
-- des soirées, et les étapes que l'hôte a gardées.
ALTER TABLE "RulesGuide" ADD COLUMN "guestShareCode" TEXT,
ADD COLUMN "guestEtapes" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateIndex
CREATE UNIQUE INDEX "RulesGuide_guestShareCode_key" ON "RulesGuide"("guestShareCode");
