// Mode hors ligne : la ludothèque et une fiche déjà ouvertes s'affichent
// encore sans réseau, une page jamais ouverte donne la page de repli, et
// la page de connexion efface les copies.
//
// Le service worker n'est enregistré qu'en production : ce parcours ne
// tourne donc que sur le build de production (CI=1, cf.
// playwright.config.ts). Les autres parcours bloquent les service
// workers ; celui-ci les autorise.

import { expect, test, type Page } from "@playwright/test";
import { loginAsOwner, seededIds } from "./helpers";

test.use({ serviceWorkers: "allow" });

test.skip(
  !process.env.CI,
  "Service worker enregistré seulement en production : lancer avec CI=1 sur le build standalone.",
);

/** Attend que la page à cette adresse soit gardée dans le cache des pages. */
async function waitForCachedPage(page: Page, path: string) {
  await expect
    .poll(
      () =>
        page.evaluate(async (p) => {
          const names = await caches.keys();
          const pages = names.find((n) => n.startsWith("grenier-pages-"));
          if (!pages) return false;
          const cache = await caches.open(pages);
          return !!(await cache.match(new URL(p, location.origin).href));
        }, path),
      { timeout: 15_000 },
    )
    .toBe(true);
}

test("collection et fiche restent consultables hors ligne", async ({
  page,
  context,
}) => {
  const { gameId } = await seededIds();
  await loginAsOwner(page);

  await page.goto("/");
  // Le service worker prend la main sur la page.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await waitForCachedPage(page, "/");
  await waitForCachedPage(page, "/hors-ligne");

  // La fiche, ouverte par une navigation douce (lien de la grille) : la
  // page la signale au service worker, qui la garde.
  await page.locator(`a[href="/library/${gameId}"]`).first().click();
  await page.waitForURL(`**/library/${gameId}`);
  await expect(page.getByRole("heading", { name: "E2E Catan" })).toBeVisible();
  await waitForCachedPage(page, `/library/${gameId}`);

  await context.setOffline(true);

  // La ludothèque, rechargée sans réseau, avec le bandeau daté.
  await page.goto("/");
  await expect(page.locator(`a[href="/library/${gameId}"]`).first()).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Hors ligne" })).toHaveText(
    /Hors ligne, données du \d{2}\/\d{2}/,
  );

  // La fiche, depuis la grille : Next ne joint pas le serveur et bascule
  // sur une navigation classique, servie par le cache.
  await page.locator(`a[href="/library/${gameId}"]`).first().click();
  await page.waitForURL(`**/library/${gameId}`);
  await expect(page.getByRole("heading", { name: "E2E Catan" })).toBeVisible();

  // Une page jamais ouverte : la page de repli.
  await page.goto("/history");
  await expect(page.getByRole("heading", { name: "Pas de réseau" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ma ludothèque" })).toBeVisible();

  // Le réseau revient ; arriver sur la connexion efface les copies
  // privées, la page de repli reste.
  await context.setOffline(false);
  await page.goto("/login");
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const names = await caches.keys();
        const pages = names.find((n) => n.startsWith("grenier-pages-"));
        if (!pages) return [];
        const cache = await caches.open(pages);
        return (await cache.keys()).map((r) => new URL(r.url).pathname);
      }),
    )
    .toEqual(["/hors-ligne"]);
});

test("le guide des règles est gardé en entier pour la table", async ({ page, context }) => {
  test.setTimeout(120_000);
  const { gameId } = await seededIds();
  await loginAsOwner(page);
  const base = `/library/${gameId}/guide`;

  // Un guide à importer (le guide d'essai v2) : il s'ouvre sur « Ta partie ».
  await page.goto(`${base}/importer`);
  await expect(async () => {
    await page.getByLabel("Fichier du guide (JSON)").setInputFiles("e2e/fixtures/guide-v2.json");
    await expect(page.getByText("Guide valide : Jeu d'essai v2")).toBeVisible({ timeout: 2_000 });
  }).toPass();
  await page.getByRole("button", { name: /Enregistrer le guide|Remplacer le guide actuel/ }).click();
  await page.waitForURL(`**${base}`);
  await page.getByRole("button", { name: "Toutes les règles, sans filtre" }).click();

  // La copie se fait en fond, puis le guide le dit.
  await expect(page.getByRole("status").filter({ hasText: /Disponible hors ligne · \d+ pages/ })).toBeVisible({
    timeout: 60_000,
  });
  // Une fiche jamais ouverte est déjà gardée, onglet « détail » compris.
  await waitForCachedPage(page, `${base}/fiche/kraken?vue=detail`);

  await context.setOffline(true);
  await page.goto(`${base}/fiche/kraken?vue=detail`);
  await expect(page.getByRole("heading", { level: 1, name: /Kraken/ })).toBeVisible();
  // Ce qui attend le réseau est dit clairement.
  await expect(page.getByRole("note").filter({ hasText: "Sans réseau" })).toBeVisible();
  // Une recherche n'est pas gardée : la page de repli.
  await page.goto(`${base}?q=navire`);
  await expect(page.getByRole("heading", { name: "Pas de réseau" })).toBeVisible();
  await context.setOffline(false);
});
