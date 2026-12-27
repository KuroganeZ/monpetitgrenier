// « Noter mes jeux » (/tri) : on note un jeu d'un toucher, le suivant
// arrive ; « Passer » le laisse pour plus tard.

import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { loginAsOwner } from "./helpers";
import { dragLeft } from "./swipe-helpers";

const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
const tag = Date.now().toString(36).slice(-5);
const slugs = [`e2e-tri-a-${tag}`, `e2e-tri-b-${tag}`, `e2e-tri-c-${tag}`];
let ratedGameId: string | null = null;

test.beforeAll(async () => {
  // Trois jeux sans note : un à noter, un à passer, et un suivant dont
  // on vérifie l'arrivée même si tous les autres jeux sont déjà notés.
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
  const swipeCard = page.locator("article").filter({ has: title });
  // Annuler un balayage (ou commencer à pincer) ne doit pas sauter le jeu.
  for (const end of ["pointercancel", "second-touch"] as const) {
    await dragLeft(swipeCard, end);
    await expect(title).toHaveText(first);
    await expect(page.getByText("0 noté", { exact: true })).toBeVisible();
  }

  await page.getByRole("textbox", { name: /Note précise/ }).fill("9,5");
  await page.getByRole("button", { name: "Valider la note précise" }).click();
  await expect(title).not.toHaveText(first, { timeout: 15_000 });
  await expect(page.getByText("1 noté", { exact: true })).toBeVisible();

  const note = await db.personalGameNote.findFirst({
    where: { game: { name: first }, rating: 9.5 },
    select: { gameId: true },
  });
  expect(note).not.toBeNull();
  ratedGameId = note!.gameId;

  // « Passer » : le jeu suivant, sans note.
  const second = (await title.textContent())!;
  await page.getByRole("button", { name: /Passer/ }).click();
  await expect(title).not.toHaveText(second);
  await expect(page.getByText("1 noté", { exact: true })).toBeVisible();
  const skipped = await db.game.findFirstOrThrow({ where: { name: second }, include: { personalNote: true } });
  expect(skipped.personalNote?.rating ?? null).toBeNull();
});


test("note sur 10 : ancien 4/5, demi-points, filtre et effacement sans toucher à BGG", async ({ page }) => {
  const owner = await db.user.findFirstOrThrow();
  const game = await db.game.create({ data: {
    name: `Échelle 10 ${tag}`, slug: `e2e-echelle-10-${tag}`,
    minPlayers: 2, maxPlayers: 4, bggRating: 7.84,
    personalNote: { create: { userId: owner.id, rating: 8 } },
  } });
  try {
    await loginAsOwner(page);
    const url = `/library/${game.id}`;
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(url);
    const summary = page.locator("[data-rating-summary]");
    const openRating = async () => {
      await page.getByRole("button", { name: "Modifier ma note", exact: true }).click();
      await expect(page.getByRole("group", { name: "Ma note sur 10" })).toBeVisible();
    };
    await expect(summary).toHaveText("8/10");
    await openRating();
    const rating = page.getByRole("group", { name: "Ma note sur 10" });
    await expect(rating.getByText("8/10", { exact: true })).toBeVisible();
    const buttons = rating.getByRole("button", { name: /sur 10$/ });
    await expect(buttons).toHaveCount(10);
    expect(await buttons.first().evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    await expect(rating.getByRole("button", { name: "8 sur 10", exact: true })).toHaveAttribute("aria-pressed", "true");
    const precise = rating.getByRole("textbox", { name: /Note précise/ });
    await precise.fill("8,25");
    await rating.getByRole("button", { name: "Valider la note précise" }).click();
    await expect(precise).toHaveAttribute("aria-invalid", "true");
    expect((await db.personalGameNote.findUniqueOrThrow({ where: { gameId: game.id } })).rating).toBe(8);
    await precise.fill("8,5");
    await precise.press("Enter");
    await expect.poll(async () => (await db.personalGameNote.findUnique({ where: { gameId: game.id } }))?.rating).toBe(8.5);
    await page.reload();
    await expect(summary).toHaveText("8,5/10");
    await openRating();
    await expect(rating.getByText("8,5/10", { exact: true })).toBeVisible();
    await page.setViewportSize({ width: 1440, height: 900 });
    await precise.fill("9.5");
    await rating.getByRole("button", { name: "Valider la note précise" }).click();
    await expect.poll(async () => (await db.personalGameNote.findUnique({ where: { gameId: game.id } }))?.rating).toBe(9.5);
    await page.goto(`/?q=${encodeURIComponent(game.name)}&minScore=10`);
    await expect(page.locator(`a[href^="${url}"]`)).toHaveCount(0);
    await page.goto(`/?q=${encodeURIComponent(game.name)}&minScore=9,5`);
    await expect(page.locator(`a[href^="${url}"]`).first()).toBeVisible();
    await expect(page.locator(`a[href^="${url}"]`).first()).toContainText("9,5");
    // Le filtre précis propose les demi-points sans doubler les boutons.
    await page.getByRole("button", { name: /^Filtres/ }).click();
    await expect(page.getByRole("combobox", { name: "Ma note minimale" })).toHaveValue("9.5");
    await page.getByRole("combobox", { name: "Ma note minimale" }).selectOption("10");
    await page.getByRole("button", { name: /^(Voir \d+ jeux?|Aucun jeu)$/ }).click();
    await page.waitForURL(/minScore=10/);
    await expect(page.locator(`a[href^="${url}"]`)).toHaveCount(0);
    await page.goto(`/?q=${encodeURIComponent(game.name)}&minRating=4`);
    await expect(page.locator(`a[href^="${url}"]`).first()).toBeVisible();
    await page.goto(url);
    await openRating();
    await rating.getByRole("button", { name: "Effacer", exact: true }).click();
    await expect.poll(async () => (await db.personalGameNote.findUnique({ where: { gameId: game.id } }))?.rating).toBeNull();
    await page.reload();
    await expect(summary).toHaveText("Non noté");
    expect((await db.game.findUniqueOrThrow({ where: { id: game.id } })).bggRating).toBe(7.84);
  } finally {
    await db.game.delete({ where: { id: game.id } });
  }
});
