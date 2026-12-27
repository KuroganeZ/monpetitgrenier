// Rétrospective de l'année : la page s'ouvre sur ses cartes, et chaque
// carte existe en image PNG au format story, réservée au propriétaire.
//
// Le test pose lui-même une partie dans l'année (et la retire) : il ne
// dépend pas de ce que les autres parcours ont laissé dans le journal.

import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { loginAsOwner, seededIds } from "./helpers";

test("ouvrir la rétro de l'année et récupérer une carte en image", async ({
  page,
  request,
}) => {
  const year = new Date().getFullYear();
  const { gameId } = await seededIds();
  const db = new PrismaClient({
    datasources: { db: { url: process.env.E2E_DATABASE_URL } },
  });
  const play = await db.play.create({ data: { gameId, playedAt: new Date() } });

  try {
    // Sans session, l'image est refusée.
    const anonymous = await request.get(`/retro/${year}/carte/jeux`);
    expect(anonymous.status()).toBe(401);

    await loginAsOwner(page);
    await page.goto("/history");
    await page.locator("main").getByRole("link", { name: "Rétrospective de l'année" }).click();
    await page.waitForURL(/\/retro\/\d{4}$/);

    await page.goto(`/retro/${year}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Rétro ${year}`);
    // Mode histoire : une carte à la fois ; on avance jusqu'au jeu de l'année.
    const card = page.getByRole("article", { name: /^Le jeu de l'année/ });
    for (let i = 0; i < 6 && !(await card.isVisible()); i++) {
      await page.getByRole("button", { name: "Carte suivante" }).click();
    }
    await expect(card.getByRole("heading", { name: "E2E Catan" })).toBeVisible();

    const res = await page.request.get(`/retro/${year}/carte/jeux`);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/png");
    const png = await res.body();
    // Signature PNG, puis largeur et hauteur de l'en-tête IHDR.
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(1080);
    expect(png.readUInt32BE(20)).toBe(1920);

    // Une carte inconnue n'existe pas.
    expect((await page.request.get(`/retro/${year}/carte/inconnue`)).status()).toBe(404);
  } finally {
    await db.play.delete({ where: { id: play.id } });
    await db.$disconnect();
  }
});
