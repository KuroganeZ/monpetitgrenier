import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { E2E_OWNER } from "./global-setup";
import { loginAsOwner, openLibraryControls } from "./helpers";

// Le vrai moteur de catalogue sur la base de recette, pas les fixtures JS
// du laboratoire. Les titres, notes et intentions ne touchent aucune donnée
// réelle ; ils sont supprimés à la fin de chaque test.
test("Catalogue A : retrouver, filtrer, noter, revenir avec la même position et les mêmes choix", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const owner = await db.user.findUniqueOrThrow({ where: { email: E2E_OWNER.email } });
  const prefix = `R10-${randomUUID().slice(0, 7)}`;
  const longName = `${prefix} L’île 50% + cœur : Les Chroniques de la Citadelle Oubliée, Les Royaumes des Brumes et l’Ascension du Dernier Gardien`;
  const games: Awaited<ReturnType<typeof db.game.create>>[] = [];
  try {
    for (let i = 0; i < 14; i++) {
      games.push(await db.game.create({ data: {
        name: i === 13 ? longName : `${prefix} A-${String(i).padStart(2, "0")}`,
        slug: randomUUID(), minPlayers: 2, maxPlayers: 4, durationMin: i === 13 ? null : 30, durationMax: i === 13 ? null : 60,
        complexity: 3.8, personalNote: { create: { userId: owner.id, rating: 8.5, comment: "À préserver" } },
        ...(i === 13 ? { focusPlans: { create: { ownerId: owner.id, play: true, learn: true } } } : {}),
      } }));
    }
    await loginAsOwner(page);
    await page.goto("/");
    const field = page.getByRole("searchbox", { name: "Chercher dans ta ludothèque" });
    const scope = page.getByRole("combobox", { name: "Étagère" });
    const sort = page.getByRole("combobox", { name: "Trier les jeux" });
    const catalogue = page.locator("[data-library-catalogue]");
    const card = catalogue.locator(`[data-game-card="${games[13].id}"]`);
    const cover = card.locator("a[data-cover-id]");
    await expect(page.getByRole("region", { name: "À explorer bientôt", exact: true })).toBeVisible();
    await field.fill(prefix);
    await expect(page).toHaveURL(url => url.searchParams.get("q") === prefix);
    await expect(catalogue.locator("a[data-cover-id]")).toHaveCount(14);
    await expect(page.getByRole("region", { name: "À explorer bientôt", exact: true })).toHaveCount(0);
    const initialControls = await openLibraryControls(page);
    await scope.selectOption("disponibles");
    await sort.selectOption("nom");
    await initialControls.commit();
    await expect(page).toHaveURL(url => url.searchParams.get("rayon") === "disponibles");
    await expect(page).toHaveURL(url => url.searchParams.get("sort") === "nom");
    await expect(field).toHaveValue(prefix);
    await expect(card).toBeVisible();
    await expect(card.locator("[data-focus-trigger]")).toHaveAttribute("data-focus-state", "both");
    await expect(card).toContainText("8,5/10");
    await expect(card).toContainText("Durée à renseigner");
    const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: innerWidth }));
    expect(width.scroll).toBeLessThanOrEqual(width.viewport + 1);

    // La sélection multiple n'est pas remplacée par une simulation : note
    // par demi-point, confirmation et état métier réellement enregistrés.
    await page.getByRole("button", { name: "Sélectionner" }).click();
    await cover.click();
    await expect(page.getByText("1 jeu sélectionné").first()).toBeVisible();
    await page.getByRole("toolbar", { name: "Actions sur la sélection" }).getByRole("button", { name: "Noter" }).click();
    const rating = page.getByRole("dialog");
    await expect(rating).toBeVisible();
    // Le curseur partagé ne modifie la sélection qu’après Appliquer.
    await rating.getByRole("slider", { name: "Ajuster la note par demi-point" }).fill("9.5");
    expect((await db.personalGameNote.findUniqueOrThrow({ where: { gameId: games[13].id } })).rating).toBe(8.5);
    await rating.getByRole("button", { name: "Appliquer", exact: true }).click();
    await expect.poll(async () => (await db.personalGameNote.findUnique({ where: { gameId: games[13].id } }))?.rating).toBe(9.5);
    await page.getByRole("button", { name: "Terminé" }).click();
    await expect(card).toContainText("9,5/10");

    await cover.scrollIntoViewIfNeeded();
    const scrollBefore = await page.evaluate(() => scrollY);
    expect(scrollBefore).toBeGreaterThan(200);
    await cover.click();
    await expect(page).toHaveURL(url => url.pathname === `/library/${games[13].id}` && url.searchParams.has("retour"));
    await page.goBack();
    await expect(field).toHaveValue(prefix);
    const backControls = await openLibraryControls(page);
    await expect(scope).toHaveValue("disponibles");
    await expect(sort).toHaveValue("nom");
    await backControls.cancel();
    await expect.poll(async () => Math.abs(await page.evaluate(() => scrollY) - scrollBefore)).toBeLessThan(80);
    // Le retour explicite n'est pas un back aveugle (les onglets de fiche
    // peuvent avoir ajouté des entrées), mais retrouve aussi le défilement.
    await cover.click();
    await expect(page).toHaveURL(url => url.pathname === `/library/${games[13].id}`);
    await page.getByRole("link", { name: "Retour à la ludothèque" }).click();
    await expect(field).toHaveValue(prefix);
    await expect.poll(async () => Math.abs(await page.evaluate(() => scrollY) - scrollBefore)).toBeLessThan(80);

    // Même contexte en vue tableau, y compris les caractères réservés du
    // titre recherchés par q. Le retour explicite transporte le contexte.
    await field.fill(`${prefix} L’île 50% + cœur`);
    await expect(catalogue.locator("a[data-cover-id]")).toHaveCount(1);
    const listControls = await openLibraryControls(page);
    await listControls.controls.getByRole("button", { name: "Vue liste" }).click();
    await listControls.commit();
    await expect(page).toHaveURL(url => url.searchParams.get("view") === "table");
    const row = catalogue.locator(`tr[data-cover-id="${games[13].id}"]`);
    await expect(row).toBeVisible();
    await row.getByRole("link", { name: longName }).click();
    await expect(page).toHaveURL(url => url.pathname === `/library/${games[13].id}`);
    await page.getByRole("link", { name: "Retour à la ludothèque" }).click();
    await expect(field).toHaveValue(`${prefix} L’île 50% + cœur`);
    const returnedList = await openLibraryControls(page);
    await expect(scope).toHaveValue("disponibles");
    await expect(sort).toHaveValue("nom");
    await expect(returnedList.controls.getByRole("button", { name: "Vue liste" })).toHaveAttribute("aria-pressed", "true");
    await returnedList.cancel();
    await expect(row).toBeVisible();
    await field.fill(`${prefix} sans résultat`);
    await expect(page.getByText("Aucun jeu ne correspond", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Effacer la recherche" }).click();
    await expect(field).toHaveValue("");
    await expect(field).toBeFocused();
    expect(await db.personalGameNote.findUnique({ where: { gameId: games[13].id } })).toMatchObject({ rating: 9.5, comment: "À préserver" });
    expect(await db.gameFocus.findUnique({ where: { ownerId_gameId: { ownerId: owner.id, gameId: games[13].id } } })).toMatchObject({ play: true, learn: true });
  } finally {
    await db.game.deleteMany({ where: { id: { in: games.map(game => game.id) } } });
    await db.$disconnect();
  }
});
