// Choisir les joueurs d'une partie sans taper : un ami du carnet s'ajoute
// d'un toucher, dans la ligne vide, et disparaît des propositions.

import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { loginAsOwner } from "./helpers";

const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
const name = `Zélie${Date.now().toString(36).slice(-5)}`;

test.beforeAll(async () => {
  // Au moins un ami dans le carnet, même si ce test tourne seul.
  await db.player.create({ data: { name, nameKey: name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "") } });
});

test.afterAll(async () => {
  await db.player.deleteMany({ where: { name } });
  await db.$disconnect();
});

test("un ami du carnet s'ajoute d'un toucher", async ({ page }) => {
  await loginAsOwner(page);
  // « C'est déjà fini » : la porte où les lignes se retirent sans animation.
  await page.goto("/parties/nouvelle?mode=fini");
  await page.getByRole("link", { name: /E2E Catan/ }).first().click();

  // Une seule ligne, vide.
  const names = page.getByLabel("Prénom du joueur");
  const removeLine = page.getByRole("button", { name: /^Retirer (?!un point)/ });
  while ((await names.count()) > 1) await removeLine.last().click();
  await names.first().fill("");

  const carnet = page.getByRole("region", { name: "Tes joueurs" });
  const chip = carnet.getByRole("button").first();
  const label = (await chip.getAttribute("aria-label"))!;
  const friend = label.replace(/^Ajouter /, "");
  await chip.click();

  await expect(names.first()).toHaveValue(friend);
  await expect(carnet.getByRole("button", { name: label, exact: true })).toHaveCount(0);
});
