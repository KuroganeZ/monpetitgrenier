import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { loginAsOwner, seededIds } from "./helpers";

test("navigation par usages : destinations et géométrie stables du téléphone au bureau", async ({ page }) => {
  await loginAsOwner(page);
  const nav = page.getByRole("navigation", { name: "Navigation principale", exact: true });
  const primary = ["Ludothèque", "Jouer", "Griotte", "Journal"];
  for (const width of [320, 390, 768, 1024, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/listes?liste=envies");
    await expect(nav.getByRole("link")).toHaveCount(4);
    await expect(nav.locator('a[aria-current="page"]')).toHaveAccessibleName("Ludothèque");
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const before = await Promise.all(primary.map(name => nav.getByRole("link", { name, exact: true }).boundingBox()));
    await nav.getByRole("link", { name: "Jouer", exact: true }).click();
    await expect(page).toHaveURL(/\/jouer$/);
    await expect(nav.locator('a[aria-current="page"]')).toHaveAccessibleName("Jouer");
    const after = await Promise.all(primary.map(name => nav.getByRole("link", { name, exact: true }).boundingBox()));
    expect(after).toEqual(before);
    await expect(page.locator("main").getByRole("link", { name: /Lancer une partie/ })).toHaveAttribute("href", "/parties/nouvelle?mode=direct");
    await expect(page.locator("main").getByRole("link", { name: /Saisir un résultat/ })).toHaveAttribute("href", "/parties/nouvelle?mode=fini");
    await expect(page.locator("main").getByRole("link", { name: /Organiser une soirée/ })).toHaveAttribute("href", "/nights/new");
    await page.locator("main").getByRole("link", { name: /Lancer une partie/ }).click();
    await expect(page).toHaveURL(/parties\/nouvelle\?mode=direct/);
    await expect(nav.locator('a[aria-current="page"]')).toHaveAccessibleName("Jouer");
  }

  // La variante haute et le rail partagent les mêmes repères.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const shell = page.locator(".mpg-owner");
  await expect(shell).toHaveAttribute("data-desktop-nav", "rail");
  await page.getByRole("button", { name: "Navigation PC : en haut" }).click();
  await expect(shell).toHaveAttribute("data-desktop-nav", "top");
  await nav.getByRole("link", { name: "Journal" }).click();
  await expect(shell).toHaveAttribute("data-desktop-nav", "top");
  await expect(nav.locator('a[aria-current="page"]')).toHaveAccessibleName("Journal");
  await page.getByRole("button", { name: "Navigation PC : rail" }).click();
  await expect(shell).toHaveAttribute("data-desktop-nav", "rail");
});

test("ludothèque, journal, menu et soirées gardent les actions historiques", async ({ page }) => {
  await loginAsOwner(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const nav = page.getByRole("navigation", { name: "Navigation principale", exact: true });
  await page.goto("/");
  // Sur téléphone, le raccourci listes conserve son nom accessible sans
  // casser le mot-symbole. Vérifie la géométrie réelle du texte, pas le CSS seul.
  const header = page.locator(".mpg-owner > header");
  const brand = header.getByRole("link", { name: "Mon Petit Grenier — accueil" });
  const wordmark = brand.getByText("Mon Petit Grenier", { exact: true });
  const lists = header.getByRole("link", { name: "Mes listes", exact: true });
  const menu = header.getByRole("link", { name: "Menu", exact: true });
  await page.evaluate(() => document.fonts.ready);
  await expect(lists.locator("span")).toHaveCSS("position", "absolute");
  await expect.poll(() => wordmark.evaluate(node => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return range.getClientRects().length;
  })).toBe(1);
  const [brandBox, wordmarkBox, listsBox, menuBox] = await Promise.all([
    brand.boundingBox(), wordmark.boundingBox(), lists.boundingBox(), menu.boundingBox(),
  ]);
  expect(brandBox && wordmarkBox && listsBox && menuBox).toBeTruthy();
  expect(wordmarkBox!.width).toBeGreaterThan(100);
  expect(brandBox!.x + brandBox!.width).toBeLessThanOrEqual(listsBox!.x);
  expect(listsBox!.width).toBeGreaterThanOrEqual(44);
  expect(listsBox!.height).toBeGreaterThanOrEqual(44);
  expect(listsBox!.x + listsBox!.width).toBeLessThanOrEqual(menuBox!.x);
  expect(menuBox!.x + menuBox!.width).toBeLessThanOrEqual(390);
  await lists.click();
  await expect(page).toHaveURL(/\/listes$/);
  await page.getByRole("link", { name: /Acquisitions/ }).click();
  await expect(page).toHaveURL(/liste=achats/);
  await expect(nav.locator('a[aria-current="page"]')).toHaveAccessibleName("Ludothèque");
  await page.getByRole("link", { name: "Noter mes jeux", exact: true }).click();
  await expect(page).toHaveURL(/\/tri$/);
  await nav.getByRole("link", { name: "Journal" }).click();
  await expect(page).toHaveURL(/\/history$/);
  for (const label of ["Bilan", "Classements", "Défis", "Rétrospective de l'année"]) {
    await expect(page.locator("main").getByRole("link", { name: label, exact: true })).toBeVisible();
  }
  await page.locator("main").getByRole("link", { name: "Bilan", exact: true }).click();
  await expect(nav.locator('a[aria-current="page"]')).toHaveAccessibleName("Journal");
  await page.getByRole("link", { name: "Menu", exact: true }).click();
  await expect(page).toHaveURL(/\/more$/);
  await expect(nav.locator('a[aria-current="page"]')).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Menu", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.locator("main").getByRole("link", { name: "Partager ma ludothèque" })).toHaveAttribute("href", "/settings#partage");
  await expect(page.locator("main").getByRole("button", { name: "Se déconnecter" })).toBeVisible();
  await page.locator("main").getByRole("link", { name: "Amis", exact: true }).click();
  await expect(page).toHaveURL(/\/amis$/);
  await expect(page.getByRole("link", { name: "Menu", exact: true })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "Jouer" }).click();
  await page.locator("main").getByRole("link", { name: /Mes soirées/ }).click();
  await expect(page).toHaveURL(/\/nights$/);
  await expect(nav.locator('a[aria-current="page"]')).toHaveAccessibleName("Jouer");
});

test("Griotte liste les vrais guides disponibles, filtre et garde le repère sur les liens profonds", async ({ page, request }) => {
  const { gameId } = await seededIds();
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  // Un guide fictif isolé du Catan partagé avec les autres parcours.
  const game = await db.game.create({ data: { name: "Éclipse de recette Griotte", slug: "e2e-griotte-" + Date.now(), minPlayers: 2, maxPlayers: 4 } });
  try {
    await db.rulesGuide.create({ data: { gameId: game.id, content: JSON.parse(readFileSync("e2e/fixtures/guide-exemple.json", "utf8")) } });
    const unauth = await request.get("/griotte", { maxRedirects: 0 });
    expect(unauth.status()).toBeGreaterThanOrEqual(300);
    expect(unauth.status()).toBeLessThan(400);
    await loginAsOwner(page);
    const nav = page.getByRole("navigation", { name: "Navigation principale", exact: true });
    await nav.getByRole("link", { name: "Griotte", exact: true }).click();
    await expect(page).toHaveURL(/\/griotte$/);
    const search = page.getByRole("searchbox", { name: "Rechercher un guide" });
    await search.fill("n'existe pas");
    await expect(page.getByText("Aucun guide ne correspond à cette recherche.")).toBeVisible();
    await search.fill("eclipse");
    await expect(page.locator("main").getByRole("link", { name: /Éclipse de recette Griotte/ })).toBeVisible();
    await page.locator("main").getByRole("link", { name: /Éclipse de recette Griotte/ }).click();
    await expect(page).toHaveURL(new RegExp("/library/" + game.id + "/guide$"));
    await expect(nav.locator('a[aria-current="page"]')).toHaveAccessibleName("Griotte");
    await nav.getByRole("link", { name: "Griotte", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Récemment consultés" })).toBeVisible();
    await page.goto(`/library/${gameId}`);
    await expect(nav.locator('a[aria-current="page"]')).toHaveAccessibleName("Ludothèque");
  } finally {
    await db.game.delete({ where: { id: game.id } });
    await db.$disconnect();
  }
});
