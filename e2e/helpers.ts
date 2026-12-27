// Outils partagés par les audits (accessibilité, mise en page) : connexion
// du propriétaire et liste des écrans principaux.

import path from "node:path";
import { expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { E2E_NIGHT_SHARECODE, E2E_OWNER } from "./global-setup";

/**
 * Sur la page d'import d'un guide, donne le fichier jusqu'à l'aperçu
 * « Guide valide : {name} ».
 *
 * Le formulaire ne lit le fichier qu'une fois la page hydratée : donné
 * avant, il est perdu. Et Chrome ne signale AUCUN changement quand on
 * redonne le même fichier au champ : sans le vider d'abord, les essais
 * suivants ne servaient à rien (échecs au hasard en CI, quand le test
 * allait plus vite que l'hydratation).
 */
export async function chooseGuideFile(page: Page, file: string, name: string) {
  const input = page.getByLabel("Fichier du guide (JSON)");
  try {
    await expect(async () => {
      await input.setInputFiles([]);
      await input.setInputFiles(path.resolve(file));
      await expect(page.getByText(`Guide valide : ${name}`)).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
  } catch (err) {
    // Diagnostic dans le journal de la CI : où est-on, et que dit la page ?
    console.log("import du guide :", page.url(), (await page.locator("main").innerText()).slice(0, 600));
    throw err;
  }
}

export async function loginAsOwner(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

// Les identifiants de la fiche et de la soirée créées par global-setup.
export async function seededIds() {
  const db = new PrismaClient({
    datasources: { db: { url: process.env.E2E_DATABASE_URL } },
  });
  try {
    const game = await db.game.findUniqueOrThrow({ where: { slug: "e2e-catan" } });
    const night = await db.night.findUniqueOrThrow({
      where: { shareCode: E2E_NIGHT_SHARECODE },
    });
    return { gameId: game.id, nightId: night.id };
  } finally {
    await db.$disconnect();
  }
}

/** Les écrans principaux du propriétaire (connecté). */
export async function ownerScreens() {
  const { gameId, nightId } = await seededIds();
  return [
    "/",
    "/?view=table",
    `/library/${gameId}`,
    `/nights/${nightId}`,
    "/listes",
    "/jouer",
    "/griotte",
    "/history",
    "/more",
    "/parties/nouvelle",
    "/tri",
    "/defis",
    "/library/new",
    "/settings",
    `/retro/${new Date().getFullYear()}`,
  ];
}
