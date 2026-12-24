-- Liaison explicite au sujet OAuth (empreinte de l'émetteur, de l'audience, du sujet et du client).
ALTER TABLE "McpGrant" ADD COLUMN "oauthSubjectKey" TEXT;
CREATE UNIQUE INDEX "McpGrant_oauthSubjectKey_key" ON "McpGrant"("oauthSubjectKey");
