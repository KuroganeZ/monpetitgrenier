import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { loginAsOwner } from "./helpers";

function testDatabase() {
  const url = process.env.E2E_DATABASE_URL;
  if (!url) throw new Error("Base de test requise");
  return new PrismaClient({ datasources: { db: { url } } });
}

test("un homonyme hors collection ne modifie pas la boîte possédée", async ({ page }) => {
  const db = testDatabase();
  const slug = "homonyme-" + Date.now();
  const title = "Catan " + slug;
  const memory = "Chez les voisins " + slug;
  try {
    const { id: gameId } = await db.game.create({
      data: { name: title, slug, minPlayers: 2, maxPlayers: 4 },
    });
    await loginAsOwner(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/history");
    await page.waitForLoadState("networkidle");
    await page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name: "Jouer" }).click();
    await page.getByRole("button", { name: "Actions rapides" }).click();
    const sheet = page.getByRole("dialog", { name: "Actions rapides" });
    await expect(sheet.getByText("On enchaîne ?")).toBeVisible();
    await sheet.getByRole("link", { name: "Jeu hors collection" }).click();
    await page.getByLabel("Nom du jeu").fill(title);
    await page.getByRole("button", { name: "Continuer" }).click();
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Prénom du joueur").first().fill("Camille");
    await page.getByLabel(/Un souvenir de la partie/).fill(memory);
    await page.getByRole("button", { name: "Enregistrer la partie" }).click();
    await expect(page).toHaveURL(/history.*filtre=hors/);
    await page.reload();
    await page.getByRole("button", { name: new RegExp("Détail : " + title) }).click();
    await expect(page.getByRole("dialog", { name: "Détail de la partie" }).locator("blockquote").filter({ hasText: memory })).toBeVisible();
    const play = await db.play.findFirstOrThrow({ where: { memory }, include: { game: true } });
    expect(play.gameId).not.toBe(gameId);
    expect(play.game.journalKey).toBe(title.toLowerCase());
    expect(play.game.partedAt).not.toBeNull();
    const owned = await db.game.findUniqueOrThrow({ where: { id: gameId } });
    expect(owned.journalKey).toBeNull();
    expect(owned.partedAt).toBeNull();
  } finally {
    await db.game.deleteMany({ where: { name: title, OR: [{ slug }, { journalKey: title.toLowerCase() }] } });
    await db.$disconnect();
  }
});

test("les quatre migrations V2 préservent les anciennes données", async () => {
  const db = testDatabase();
  const migrations = [
    "20261213103000_night_selection", "20261213150000_journal",
    "20261213183000_collection", "20261213200000_live_clock",
  ].map(name => readFileSync("prisma/migrations/" + name + "/migration.sql", "utf8"));

  // Tables minimales dans un schéma isolé. Aucune résolution vers public.
  // Même en cas de succès, la transaction est annulée avec tout le schéma.
  const rollback = new Error("Fin de la répétition");
  try {
    await db.$transaction(async tx => {
      await tx.$executeRaw`CREATE SCHEMA mpg_rehearsal`;
      await tx.$executeRaw`SET LOCAL search_path TO mpg_rehearsal`;
      await tx.$executeRaw`CREATE TABLE "User" (id text PRIMARY KEY)`;
      await tx.$executeRaw`CREATE TABLE "NightGame" (id text PRIMARY KEY)`;
      await tx.$executeRaw`CREATE TABLE "Night" (id text PRIMARY KEY)`;
      await tx.$executeRaw`CREATE TABLE "Game" (id text PRIMARY KEY, "partedAt" timestamp)`;
      await tx.$executeRaw`CREATE TABLE "Play" (id text PRIMARY KEY, "gameId" text REFERENCES "Game"(id))`;
      await tx.$executeRaw`INSERT INTO "Game" VALUES ('box', NULL)`;
      await tx.$executeRaw`INSERT INTO "Play" VALUES ('old', 'box')`;
      await tx.$executeRaw`INSERT INTO "Night" VALUES ('evening')`;
      // Fichiers SQL versionnés uniquement. PostgreSQL exécute chaque bloc en une commande.
      for (const sql of migrations) {
        await tx.$executeRawUnsafe("DO $mpg$ BEGIN\n" + sql + "\nEND $mpg$");
      }
      expect(await tx.$queryRaw`SELECT * FROM "Play"`).toEqual([{
        id: "old", gameId: "box", memory: null, originalGameId: null,
        durationSeconds: null, roundCount: null,
      }]);
      expect(await tx.$queryRaw`SELECT * FROM "Game"`).toEqual([{ id: "box", partedAt: null, journalKey: null }]);
      expect(await tx.$queryRaw`SELECT * FROM "Night"`).toEqual([{ id: "evening", chosenProposalId: null }]);
      expect(await tx.$queryRaw`SELECT * FROM "Wish"`).toEqual([]);
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) throw error;
  } finally {
    await db.$disconnect();
  }
});
