// Gros guide asymétrique : 12 thèmes, 12 camps (factions), 3 modules et
// une catégorie de profils (« profils »: true) de 25 profils + synthèse,
// des fiches avec une « origine ». On vérifie le sommaire (tous les camps,
// sans plafond), la grille des profils (synthèse épinglée, filtre local),
// la pastille d'origine, la recherche par origine, puis la grille sur
// ordinateur (trois colonnes) et au téléphone étroit (une colonne).
//
// Le guide importé est e2e/fixtures/guide-profils.json, le même que celui
// des tests unitaires (src/lib/rules-guide/profils.test.ts). Il remplace le
// guide d'E2E Catan : les autres tests qui ont besoin d'un guide importent
// le leur (guide-flow, library-share-flow).

import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

const BIG = path.resolve("e2e/fixtures/guide-profils.json");

async function importGuide(page: Page, gameId: string, file: string, name: string) {
  await page.goto(`/library/${gameId}/guide/importer`);
  // Le champ fichier n'accepte le fichier qu'une fois la page hydratée.
  await expect(async () => {
    await page.getByLabel("Fichier du guide (JSON)").setInputFiles(file);
    await expect(page.getByText(`Guide valide : ${name}`)).toBeVisible({ timeout: 2_000 });
  }).toPass();
  await page.getByRole("button", { name: /Enregistrer le guide|Remplacer le guide actuel/ }).click();
  await page.waitForURL(`**/library/${gameId}/guide`);
}

/** Nombre de colonnes distinctes occupées par les cartes de la grille. */
async function columns(page: Page): Promise<number> {
  const xs = await page
    .getByRole("list", { name: "Fiches" })
    .getByRole("listitem")
    .evaluateAll((items) => items.map((el) => Math.round(el.getBoundingClientRect().left)));
  return new Set(xs).size;
}

test("gros guide : profils en grille filtrable, origine, aucun plafond", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  await page.goto("/parties/nouvelle");
  const href = await page.getByRole("link", { name: /E2E Catan/ }).first().getAttribute("href");
  const gameId = new URL(href ?? "", page.url()).searchParams.get("jeu")!;

  await importGuide(page, gameId, BIG, "Grand jeu de profils (test)");

  // Sommaire : les 13 tuiles de thème (dont les profils, avec leur nombre
  // de fiches) et les 12 camps, sans plafond.
  await page.goto(`/library/${gameId}/guide`);
  await expect(page.getByRole("heading", { name: "Les thèmes" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Les factions jouables.*26 fiches/ })).toBeVisible();
  await expect(page.getByText("12 factions · 2 extensions")).toBeVisible();
  const camps = page.getByRole("list").filter({ has: page.getByRole("link", { name: /^Camp 1\b/ }) });
  await expect(camps.getByRole("listitem")).toHaveCount(12);

  // La catégorie de profils : la synthèse épinglée, les 25 profils en
  // grille, une colonne au téléphone.
  await page.getByRole("link", { name: /Les factions jouables/ }).click();
  await expect(page.getByRole("heading", { name: "Les factions jouables" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Synthèse.*Choisir sa faction/ })).toBeVisible();
  const grid = page.getByRole("list", { name: "Fiches" });
  await expect(grid.getByRole("listitem")).toHaveCount(25);
  await expect(grid.getByRole("link", { name: /Nomad/ })).toContainText("Prophecy of Kings");
  expect(await columns(page)).toBe(1);

  // Le filtre local : par extension, puis par nom ; la synthèse reste.
  const filter = page.getByPlaceholder(/Filtrer les 25 fiches/);
  await filter.fill("prophecy");
  await expect(page.getByText("7 fiches sur 25")).toBeVisible();
  await expect(grid.getByRole("listitem")).toHaveCount(7);
  await filter.fill("nomad");
  await expect(grid.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("link", { name: /Synthèse.*Choisir sa faction/ })).toBeVisible();
  await filter.fill("zzz");
  await expect(page.getByText("Aucune fiche ne correspond à « zzz ».")).toBeVisible();
  await filter.fill("");

  // La fiche : la pastille d'origine à côté du titre.
  await grid.getByRole("link", { name: /Nomad/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Nomad" })).toBeVisible();
  await expect(page.getByText("Origine :").locator("..")).toContainText("Prophecy of Kings");

  // La recherche trouve par l'origine.
  await page.goto(`/library/${gameId}/guide?q=${encodeURIComponent("codex keleres")}`);
  await expect(page.getByRole("heading", { name: /1 résultat pour/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Council Keleres/ })).toContainText("Codex");

  // Sur ordinateur : la grille des profils passe à trois colonnes.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/library/${gameId}/guide/theme/profils`);
  await expect(grid.getByRole("listitem")).toHaveCount(25);
  expect(await columns(page)).toBe(3);
});
