// « Défis » (/defis) : la page s'ouvre, et enregistrer une partie d'un
// jeu pas encore sorti cette année fait avancer « Jouer à N jeux
// différents ».
//
// Le jeu est créé pour le test puis supprimé (ses parties avec lui) :
// la base E2E, réutilisée d'un run à l'autre, retrouve ses compteurs.

import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { loginAsOwner } from "./helpers";

const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
const tag = Date.now().toString(36).slice(-5);
const slug = `e2e-defi-${tag}`;
const name = `Défi ${tag}`;

test.beforeAll(async () => {
  await db.game.create({ data: { name, slug, minPlayers: 1, maxPlayers: 4 } });
});

test.afterAll(async () => {
  await db.game.deleteMany({ where: { slug } });
  await db.$disconnect();
});

test("une partie enregistrée fait avancer un défi", async ({ page }) => {
  await loginAsOwner(page);

  await page.goto("/defis");
  await expect(page.getByRole("heading", { level: 1, name: /Défis/ })).toBeVisible();
  const variety = page.getByRole("progressbar", { name: /jeux différents/ });
  const before = Number(await variety.getAttribute("aria-valuenow"));

  // Le nouveau jeu fait partie de ceux à sortir… parmi d'autres : on
  // passe par l'écran « Partie » de la barre du bas.
  // La porte « C'est déjà fini » : sans elle, un jeu mène au compteur en direct.
  await page.goto("/parties/nouvelle?mode=fini");
  await page.getByRole("link", { name: new RegExp(name) }).first().click();
  await expect(page.getByRole("heading", { name })).toBeVisible();

  const names = page.getByLabel("Prénom du joueur");
  const removeLine = page.getByRole("button", { name: /^Retirer (?!un point)/ });
  while ((await names.count()) > 1) {
    await removeLine.last().click();
  }
  await names.first().fill(`Zoé${tag}`);
  await page.getByRole("button", { name: "Enregistrer la partie" }).click();
  await page.waitForURL(/\/library\/.+onglet=parties/, { timeout: 15_000 });

  await page.goto("/defis");
  await expect(variety).toHaveAttribute("aria-valuenow", String(before + 1));
});
