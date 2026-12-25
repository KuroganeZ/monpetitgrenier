CREATE TABLE "GameFocus" (
    "ownerId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "play" BOOLEAN NOT NULL DEFAULT false,
    "learn" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "GameFocus_pkey" PRIMARY KEY ("ownerId", "gameId")
);

CREATE INDEX "GameFocus_gameId_idx" ON "GameFocus"("gameId");

ALTER TABLE "GameFocus" ADD CONSTRAINT "GameFocus_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GameFocus" ADD CONSTRAINT "GameFocus_gameId_fkey"
    FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;
