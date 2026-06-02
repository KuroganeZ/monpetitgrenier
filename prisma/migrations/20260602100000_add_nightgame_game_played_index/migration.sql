-- Index pour les requêtes par jeu sur les parties jouées :
--   - fiche jeu : getGamePlayStats / getGamePlayHistory (where gameId + wasPlayed)
--   - leaderboard : getMostWinningGuests / getMostPlayedGames
-- L'unique existant (nightId, gameId) ne peut pas servir ces requêtes :
-- son préfixe gauche est nightId, pas gameId.

CREATE INDEX "NightGame_gameId_wasPlayed_idx"
  ON "NightGame"("gameId", "wasPlayed");
