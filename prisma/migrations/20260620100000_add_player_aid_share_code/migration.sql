-- Code de partage public dédié pour les aides de jeu (remplace l'usage du
-- cuid du Game comme "token" : aléatoire, révocable en le régénérant).
-- Nullable : les lignes existantes en obtiennent un à la prochaine sauvegarde.
ALTER TABLE "PlayerAid" ADD COLUMN "shareCode" TEXT;

CREATE UNIQUE INDEX "PlayerAid_shareCode_key" ON "PlayerAid"("shareCode");
