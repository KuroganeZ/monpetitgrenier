// « Noter mes jeux » (/tri) : on note un jeu d'un toucher, le suivant
// arrive ; « Passer » le laisse pour plus tard.

import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { loginAsOwner } from "./helpers";

const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
const tag = Date.now().toString(36).slice(-5);
const slugs = [`e2e-tri-a-${tag}`, `e2e-tri-b-${tag}`];
let ratedGameId: string | null = null;

test.beforeAll(async () => {
  // Au moins deux jeux sans note dans la file, quel que soit l'état de la base.
  for (const slug of slugs) {
    await db.game.create({ data: { name: `Tri ${slug.slice(-7)}`, slug, minPlayers: 2, maxPlayers: 4 } });
  }
});

test.afterAll(async () => {
  if (ratedGameId) await db.personalGameNote.updateMany({ where: { gameId: ratedGameId }, data: { rating: null } });
  await db.game.deleteMany({ where: { slug: { in: slugs } } });
  await db.$disconnect();
});

test("noter un jeu fait passer au suivant, et la note est enregistrée", async ({ page }) => {
  await loginAsOwner(page);
  await page.goto("/tri");
  const title = page.getByRole("heading", { level: 2 });
  const first = (await title.textContent())!;

  await page.getByRole("button", { name: "4 étoiles", exact: true }).click();
  await expect(title).not.toHaveText(first, { timeout: 15_000 });
  await expect(page.getByText("1 noté", { exact: true })).toBeVisible();

  const note = await db.personalGameNote.findFirst({
    where: { game: { name: first }, rating: 8 },
    select: { gameId: true },
  });
  expect(note).not.toBeNull();
  ratedGameId = note!.gameId;

  // « Passer » : le jeu suivant, sans note.
  const second = (await title.textContent())!;
  await page.getByRole("button", { name: /Passer/ }).click();
  await expect(title).not.toHaveText(second);
  await expect(page.getByText("1 noté", { exact: true })).toBeVisible();
});
