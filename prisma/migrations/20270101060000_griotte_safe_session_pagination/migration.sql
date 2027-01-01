CREATE INDEX "griotte_safe_session_owner_game_created_idx" ON "GriotteSafeSession"("ownerId", "gameId", "active", "createdAt", "id");
