// « Noter mes jeux » (/tri) : choix par demi-point, validation explicite,
// passage et retour sur le dernier choix.

import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PrismaClient } from "@prisma/client";
import { loginAsOwner } from "./helpers";
import { dragLeft } from "./swipe-helpers";

const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
const tag = Date.now().toString(36).slice(-5);
const slugs = [`e2e-tri-a-${tag}`, `e2e-tri-b-${tag}`, `e2e-tri-c-${tag}`];
const outsideSlug = `e2e-tri-outside-${tag}`;
const outsideName = `Journal seulement ${tag}`;
let ratedGameId: string | null = null;

test.beforeAll(async () => {
  // Trois jeux sans note : un à noter, un à passer, et un suivant dont
  // on vérifie l'arrivée même si tous les autres jeux sont déjà notés.
  for (const slug of slugs) {
    await db.game.create({ data: { name: `AAA Tri ${slug.slice(-7)} — Une aventure coopérative et stratégique au-delà des très anciennes frontières du monde`, slug, minPlayers: 2, maxPlayers: 4, playedBefore: true, bggRating: 7.84 } });
  }
  await db.game.create({ data: {
    name: outsideName, slug: outsideSlug, minPlayers: 2, maxPlayers: 4,
    journalKey: outsideName.toLowerCase(), partedAt: new Date(),
    plays: { create: { playedAt: new Date(), context: "EXTERIEUR" } },
  } });
});

test.afterAll(async () => {
  if (ratedGameId) await db.personalGameNote.updateMany({ where: { gameId: ratedGameId }, data: { rating: null } });
  await db.game.deleteMany({ where: { slug: { in: [...slugs, outsideSlug] } } });
  await db.$disconnect();
});

test("séance : la note est choisie, validée puis annulée sans perdre la file", async ({ page, context }, testInfo) => {
  test.setTimeout(120_000);
  await loginAsOwner(page);
  await context.addCookies([{ name: "mpg_theme", value: "system", url: testInfo.project.use.baseURL! }]);
  await page.goto("/tri");
  const title = page.locator("[data-rating-game]");
  const owned = await db.game.findMany({ where: { parentGameId: null, partedAt: null, journalKey: null }, include: { personalNote: true } });
  const unrated = owned.filter(g => g.personalNote?.rating == null).length;
  await expect(page.getByRole("progressbar", { name: "Avancement de la séance" })).toHaveAttribute("aria-valuemax", String(unrated));
  await expect(page.getByText(`${owned.length - unrated} sur ${owned.length} jeux de base notés.`, { exact: true })).toBeVisible();
  // Les jeux déjà joués de scénarios précédents peuvent passer avant le
  // fixture de ce test. Les passer via l'UI n'écrit rien en base et garantit
  // que la QA porte sur le même vrai jeu au titre long, pas un texte injecté.
  const fixture = await db.game.findUniqueOrThrow({ where: { slug: slugs[0] } });
  while (await title.textContent() !== fixture.name) {
    const prior = await title.textContent();
    expect(prior).not.toBe(outsideName);
    await page.getByRole("button", { name: "Passer", exact: true }).click();
    await expect(title).not.toHaveText(prior ?? "");
  }
  const first = fixture.name;
  for (const [width, height] of [[320, 680], [390, 844], [1440, 1000]]) {
    await page.setViewportSize({ width, height });
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await expect(title).toHaveText(first);
      await expect(page.locator("[data-rating-value]")).toHaveText("Non noté");
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      await expect(page.getByRole("slider", { name: "Ajuster la note par demi-point" })).toBeVisible();
      if (width === 390) {
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        expect(violations, JSON.stringify(violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) })))).toEqual([]);
      }
      await page.screenshot({ path: testInfo.outputPath(`j4-notation-${width}-${colorScheme}.png`), animations: "disabled", fullPage: true });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
  const initialGame = await db.game.findFirstOrThrow({ where: { name: first }, include: { personalNote: true } });
  ratedGameId = initialGame.id;
  const swipeCard = page.locator("article").filter({ has: title });
  // L'en-tête (et non la zone du curseur) reste balayable et ne saute pas
  // le jeu à l'annulation d'un geste ou pendant un pincement.
  for (const end of ["pointercancel", "second-touch"] as const) {
    await dragLeft(swipeCard, end);
    await expect(title).toHaveText(first);
    await expect(page.getByText("0 noté", { exact: true })).toBeVisible();
  }
  const slider = page.getByRole("slider", { name: "Ajuster la note par demi-point" });
  const value = page.locator("[data-rating-value]");
  const save = page.getByRole("button", { name: "Valider ma note", exact: true });
  const undo = page.getByRole("button", { name: "Annuler le dernier choix" });
  await expect(slider).toHaveAttribute("min", "1");
  await expect(slider).toHaveAttribute("max", "10");
  await expect(slider).toHaveAttribute("step", "0.5");
  await expect(value).toHaveText("Non noté");
  await expect(save).toBeDisabled();
  const bgg = page.getByRole("complementary", { name: "Ta séance" });
  await expect(bgg.getByText(initialGame.bggRating == null ? "Non renseignée" : `${String(initialGame.bggRating).replace(".", ",")}/10`, { exact: true })).toBeVisible();
  await slider.focus();
  await slider.press("End");
  await expect(value).toHaveText("10/10");
  await expect(page.getByRole("button", { name: "+ 0,5", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "− 0,5", exact: true }).click();
  await expect(value).toHaveText("9,5/10");
  await expect(title).toHaveText(first);
  expect((await db.personalGameNote.findUnique({ where: { gameId: initialGame.id } }))?.rating ?? null).toBeNull();
  // Un autre écran crée une note entre l'affichage du jeu et la validation.
  // La séance obsolète doit refuser sans toucher à la note ni aux champs voisins.
  const owner = await db.user.findFirstOrThrow();
  await db.personalGameNote.create({ data: { gameId: initialGame.id, userId: owner.id, rating: 8, comment: "Ajout concurrent", priceCents: 3200 } });
  await save.click();
  await expect(page.getByRole("alert").filter({ hasText: /note a changé/ })).toBeVisible();
  await expect(title).toHaveText(first);
  await expect(value).toHaveText("9,5/10");
  await expect(page.getByText("0 noté", { exact: true })).toBeVisible();
  expect(await db.personalGameNote.findUnique({ where: { gameId: initialGame.id } })).toMatchObject({ rating: 8, comment: "Ajout concurrent", priceCents: 3200 });
  // Restauration du fixture jetable uniquement ; le retry exerce le chemin
  // création de note quand la ligne est réellement absente.
  await db.personalGameNote.delete({ where: { gameId: initialGame.id } });
  await expect(save).toBeEnabled();
  await save.click();
  await expect(title).not.toHaveText(first, { timeout: 15_000 });
  await expect(title).toBeFocused();
  await expect(page.getByText("1 noté", { exact: true })).toBeVisible();
  expect((await db.personalGameNote.findUniqueOrThrow({ where: { gameId: initialGame.id } })).rating).toBe(9.5);
  const second = (await title.textContent())!;
  // L'annulation ne doit pas effacer une nouvelle note choisie ailleurs.
  await db.personalGameNote.update({ where: { gameId: initialGame.id }, data: { rating: 7, comment: "Modification concurrente", priceCents: 4100 } });
  await undo.click();
  await expect(page.getByRole("alert").filter({ hasText: /note a changé/ })).toBeVisible();
  await expect(title).toHaveText(second);
  await expect(page.getByText("1 noté", { exact: true })).toBeVisible();
  expect(await db.personalGameNote.findUnique({ where: { gameId: initialGame.id } })).toMatchObject({ rating: 7, comment: "Modification concurrente", priceCents: 4100 });
  // Le retour redevient possible lorsque la valeur attendue est restaurée
  // dans ce fixture ; effacement et revalidation conservent commentaire et prix.
  await db.personalGameNote.update({ where: { gameId: initialGame.id }, data: { rating: 9.5 } });
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect(title).toHaveText(first);
  await expect(value).toHaveText("9,5/10");
  await expect(page.getByText("0 noté", { exact: true })).toBeVisible();
  expect(await db.personalGameNote.findUnique({ where: { gameId: initialGame.id } })).toMatchObject({ rating: null, comment: "Modification concurrente", priceCents: 4100 });
  await save.click();
  await expect(title).toHaveText(second);
  await expect(page.getByText("1 noté", { exact: true })).toBeVisible();

  // Un passage ne crée pas de note ; le retour sur ce choix ne touche pas
  // la note précédemment validée et revient exactement au jeu passé.
  await page.getByRole("button", { name: "Passer", exact: true }).click();
  await expect(title).not.toHaveText(second);
  await expect(page.getByText("1 noté", { exact: true })).toBeVisible();
  const skipped = await db.game.findFirstOrThrow({ where: { name: second }, include: { personalNote: true } });
  expect(skipped.personalNote?.rating ?? null).toBeNull();
  await undo.click();
  await expect(title).toHaveText(second);
  await expect(value).toHaveText("Non noté");
  expect((await db.personalGameNote.findUniqueOrThrow({ where: { gameId: initialGame.id } })).rating).toBe(9.5);
  expect((await db.game.findUniqueOrThrow({ where: { id: initialGame.id } })).bggRating).toBe(initialGame.bggRating);
  expect(await db.personalGameNote.findUnique({ where: { gameId: initialGame.id } })).toMatchObject({ rating: 9.5, comment: "Modification concurrente", priceCents: 4100 });
  const outside = await db.game.findUniqueOrThrow({ where: { slug: outsideSlug }, include: { personalNote: true } });
  expect(outside.personalNote?.rating ?? null).toBeNull();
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
    const slider = rating.getByRole("slider", { name: "Ajuster la note par demi-point" });
    const save = page.getByRole("button", { name: "Valider ma note", exact: true });
    await expect(slider).toHaveAttribute("min", "1");
    await expect(slider).toHaveAttribute("max", "10");
    await expect(slider).toHaveAttribute("step", "0.5");
    expect(await slider.evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    await expect(slider).toHaveValue("8");
    await expect(save).toBeDisabled();
    await slider.press("ArrowRight");
    await expect(rating.getByText("8,5/10", { exact: true })).toBeVisible();
    expect((await db.personalGameNote.findUniqueOrThrow({ where: { gameId: game.id } })).rating).toBe(8);
    await page.getByRole("button", { name: "Annuler", exact: true }).click();
    await expect(summary).toHaveText("8/10");
    await openRating();
    await expect(slider).toHaveValue("8");
    await slider.press("ArrowRight");
    await save.click();
    await expect.poll(async () => (await db.personalGameNote.findUnique({ where: { gameId: game.id } }))?.rating).toBe(8.5);
    await page.reload();
    await expect(summary).toHaveText("8,5/10");
    await openRating();
    await expect(rating.getByText("8,5/10", { exact: true })).toBeVisible();
    await page.setViewportSize({ width: 1440, height: 900 });
    await slider.fill("9.5");
    await expect(summary).toHaveText("8,5/10");
    await save.click();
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
    expect((await db.personalGameNote.findUniqueOrThrow({ where: { gameId: game.id } })).rating).toBe(9.5);
    await save.click();
    await expect.poll(async () => (await db.personalGameNote.findUnique({ where: { gameId: game.id } }))?.rating).toBeNull();
    await page.reload();
    await expect(summary).toHaveText("Non noté");
    await openRating();
    await expect(slider).toHaveAttribute("aria-valuetext", /pas encore choisie/);
    await slider.fill("8.5");
    // Une note concurrente doit être conservée, même après un brouillon.
    await db.personalGameNote.update({ where: { gameId: game.id }, data: { rating: 7, comment: "Concurrent" } });
    await save.click();
    await expect(page.getByText(/La note a changé depuis un autre écran/)).toBeVisible();
    expect(await db.personalGameNote.findUniqueOrThrow({ where: { gameId: game.id } })).toMatchObject({ rating: 7, comment: "Concurrent" });
    // Actions rapides : même curseur, même validation.
    await page.goto(`/?q=${encodeURIComponent(game.name)}`);
    await page.locator(`[data-cover-id="${game.id}"]`).click({ button: "right" });
    const quick = page.getByRole("dialog");
    const quickSlider = quick.getByRole("slider", { name: "Ajuster la note par demi-point" });
    await expect(quickSlider).toHaveValue("7");
    await quickSlider.fill("8.5");
    expect((await db.personalGameNote.findUniqueOrThrow({ where: { gameId: game.id } })).rating).toBe(7);
    await quick.getByRole("button", { name: "Valider ma note", exact: true }).click();
    await expect.poll(async () => (await db.personalGameNote.findUnique({ where: { gameId: game.id } }))?.rating).toBe(8.5);
    // Formulaire d'édition : le curseur reste un brouillon jusqu'au submit.
    await page.goto(url + "/edit");
    const formSlider = page.getByRole("slider", { name: "Ajuster la note par demi-point" });
    await expect(formSlider).toHaveValue("8.5");
    await formSlider.fill("6.5");
    expect((await db.personalGameNote.findUniqueOrThrow({ where: { gameId: game.id } })).rating).toBe(8.5);
    await page.getByRole("button", { name: "Enregistrer les modifications" }).click();
    await expect.poll(async () => (await db.personalGameNote.findUnique({ where: { gameId: game.id } }))?.rating).toBe(6.5);
    expect((await db.game.findUniqueOrThrow({ where: { id: game.id } })).bggRating).toBe(7.84);
  } finally {
    await db.game.delete({ where: { id: game.id } });
  }
});
