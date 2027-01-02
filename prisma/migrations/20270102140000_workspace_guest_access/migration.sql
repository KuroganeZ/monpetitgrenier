ALTER TABLE "User" ADD COLUMN "workspaceGuestCode" TEXT;
CREATE UNIQUE INDEX "User_workspaceGuestCode_key" ON "User"("workspaceGuestCode");
