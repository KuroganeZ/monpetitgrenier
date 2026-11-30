// Gros guide asymétrique : 12 thèmes, 12 camps (factions), 3 modules et
// une catégorie de profils (« profils »: true) de 25 profils + synthèse,
// des fiches avec une « origine », des catégories rangées en grands thèmes
// (`groupe`). On vérifie le sommaire (sections, légende, tous les camps,
// sans plafond), la grille des profils (synthèse épinglée, règles
// communes, point à vérifier partagé, sections par origine, pastilles,
// filtre local), la fiche, la recherche par origine, puis la grille sur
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
  // Guide à modules : « Ta partie » s'ouvre à la première visite. Ce
  // parcours lit tout le guide, sans filtre.
  await page.getByRole("button", { name: "Toutes les règles, sans filtre" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

/** Nombre de colonnes distinctes occupées par les cartes de la grille. */
async function columns(page: Page, list: string): Promise<number> {
  const xs = await page
    .getByRole("list", { name: list })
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

  // Sommaire en grands thèmes (champ `groupe`) : une section par thème,
  // la légende des couleurs, la tuile des profils avec leur nombre, et
  // les 12 camps à part, sans plafond.
  await page.goto(`/library/${gameId}/guide`);
  await expect(page.getByRole("heading", { name: "Les thèmes" })).toBeVisible();
  for (const label of ["Bases de la partie", "Mécaniques et règles", "Rôles", "Opposition et défis"]) {
    await expect(page.getByRole("heading", { level: 3, name: label })).toBeVisible();
  }
  const roles = page.getByRole("region", { name: "Rôles" });
  await expect(roles.getByRole("link", { name: /Les factions jouables.*25 profils/ })).toBeVisible();
  await page.getByText("Que veulent dire les couleurs ?").click();
  await expect(page.getByRole("listitem").filter({ hasText: "Fin, aides et conseils" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Les camps" })).toBeVisible();
  await expect(page.getByText("12 camps · 2 extensions")).toBeVisible();
  const camps = page.getByRole("list").filter({ has: page.getByRole("link", { name: /^Camp 1\b/ }) });
  await expect(camps.getByRole("listitem")).toHaveCount(12);

  // La catégorie de profils : la synthèse épinglée, les règles communes,
  // le point à vérifier partagé une seule fois, les profils par origine.
  await roles.getByRole("link", { name: /Les factions jouables/ }).click();
  await expect(page.getByRole("heading", { name: "Les factions jouables" })).toBeVisible();
  await expect(page.getByText("Même tour, pouvoirs différents. · 25 profils")).toBeVisible();
  await expect(page.getByRole("link", { name: /Synthèse.*Choisir sa faction/ })).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Règles communes" }).getByRole("link", { name: "Règles communes aux factions" }),
  ).toBeVisible();
  await expect(page.getByText(/Point à vérifier, commun à ces fiches — Jetons de commandement/)).toHaveCount(1);

  // Sections par origine : « Jeu de base » (17 cartes) repliée, les autres
  // ouvertes ; une colonne au téléphone.
  const pok = page.getByRole("list", { name: "Profils — Prophecy of Kings" });
  await expect(pok.getByRole("listitem")).toHaveCount(7);
  await expect(page.getByRole("list", { name: "Profils — Jeu de base" })).toBeHidden();
  expect(await columns(page, "Profils — Prophecy of Kings")).toBe(1);
  await page.getByRole("button", { name: /Jeu de base/, expanded: false }).click();
  await expect(page.getByRole("list", { name: "Profils — Jeu de base" }).getByRole("listitem")).toHaveCount(17);

  // Les pastilles d'origine, avec leur compteur (même total que l'en-tête).
  const origins = page.getByRole("group", { name: "Filtrer par origine" });
  await expect(origins.getByRole("button", { name: "Toutes 25" })).toHaveAttribute("aria-pressed", "true");
  await origins.getByRole("button", { name: "Prophecy of Kings 7" }).click();
  await expect(page.getByText("7 profils sur 25")).toBeVisible();
  await expect(page.getByRole("list", { name: "Profils — Jeu de base" })).toHaveCount(0);
  // Cumulable avec une autre origine…
  await origins.getByRole("button", { name: "Codex 1" }).click();
  await expect(page.getByText("8 profils sur 25")).toBeVisible();
  // … et avec le texte ; la synthèse reste.
  const filter = page.getByPlaceholder(/Filtrer les 25 profils/);
  await filter.fill("nomad");
  await expect(page.getByText("1 profil sur 25")).toBeVisible();
  await expect(pok.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("link", { name: /Synthèse.*Choisir sa faction/ })).toBeVisible();
  await filter.fill("zzz");
  await expect(page.getByText("Aucun profil ne correspond à « zzz ».")).toBeVisible();
  await filter.fill("");
  await origins.getByRole("button", { name: "Toutes 25" }).click();

  // La fiche : la pastille d'origine à côté du titre, son point à
  // vérifier à elle, pas le point partagé.
  await pok.getByRole("link", { name: /Nomad/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Nomad" })).toBeVisible();
  await expect(page.getByText("Origine :").locator("..")).toContainText("Prophecy of Kings");
  await expect(page.getByText(/Point à vérifier — Flagship du Nomad/)).toBeVisible();
  await expect(page.getByText(/Jetons de commandement/)).toHaveCount(0);

  // La recherche trouve par l'origine.
  await page.goto(`/library/${gameId}/guide?q=${encodeURIComponent("codex keleres")}`);
  await expect(page.getByRole("heading", { name: /1 résultat pour/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Council Keleres/ })).toContainText("Codex");

  // Sur ordinateur : la grille des profils passe à trois colonnes.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/library/${gameId}/guide/theme/profils`);
  await expect(pok.getByRole("listitem")).toHaveCount(7);
  expect(await columns(page, "Profils — Prophecy of Kings")).toBe(3);
});
