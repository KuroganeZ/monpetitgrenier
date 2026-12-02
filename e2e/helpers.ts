// Outils partagés par les audits (accessibilité, mise en page) : connexion
// du propriétaire et liste des écrans principaux.

import type { Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { E2E_NIGHT_SHARECODE, E2E_OWNER } from "./global-setup";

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
    "/parties/nouvelle",
    "/tri",
    "/defis",
    "/library/new",
    "/settings",
    `/retro/${new Date().getFullYear()}`,
  ];
}
