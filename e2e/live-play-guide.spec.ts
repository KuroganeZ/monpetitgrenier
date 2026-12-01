// Parcours « partie en cours » avec un guide des règles : le tour de jeu
// (joueur suivant, manches), la feuille de score du guide en grand
// (décompte par catégorie, totaux reportés), « Annuler », le compteur, le
// tableau par manche, les règles sous la main, et la reprise de la partie
// après un rechargement — tout est gardé avec le brouillon.
//
// Le guide est e2e/fixtures/guide-v2.json, dont le décompte compte trois
// catégories : Navires amarrés, Contrats remplis, Pièces.

import path from "node:path";
import { expect, test } from "@playwright/test";
import { loginAsOwner } from "./helpers";

const FIXTURE = path.resolve("e2e/fixtures/guide-v2.json");

test("partie en cours : tour de jeu, feuille de score du guide, règles, reprise", async ({ page }) => {
  test.setTimeout(120_000);
  await loginAsOwner(page);
  // Le jeu E2E Catan, comme les autres parcours : par son lien « Nouvelle partie ».
  await page.goto("/parties/nouvelle");
  const href = await page.getByRole("link", { name: /E2E Catan/ }).first().getAttribute("href");
  const gameId = new URL(href ?? "", page.url()).searchParams.get("jeu")!;

  // Le guide d'essai, avec son décompte. Le fichier n'est lu qu'une fois la
  // page interactive : on le redonne tant que l'aperçu n'est pas apparu.
  await page.goto(`/library/${gameId}/guide/importer`);
  try {
    await expect(async () => {
      await page.getByLabel("Fichier du guide (JSON)").setInputFiles(FIXTURE);
      await expect(page.getByText("Guide valide : Jeu d'essai v2")).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
  } catch (err) {
    // Diagnostic dans le journal de la CI : où est-on, et que dit la page ?
    console.log("import du guide :", page.url(), (await page.locator("main").innerText()).slice(0, 600));
    throw err;
  }
  await page.getByRole("button", { name: /Enregistrer le guide|Remplacer le guide actuel/ }).click();
  await page.waitForURL(`**/library/${gameId}/guide`);

  // Deux joueurs, exactement (une partie d'un autre test peut traîner).
  await page.goto(`/parties/en-cours?jeu=${gameId}`);
  const restart = page.getByRole("button", { name: "Recommencer" });
  if (await restart.isVisible()) await restart.click();
  const names = page.getByLabel("Prénom du joueur");
  const removeLine = page.getByRole("button", { name: /^Retirer / });
  // Une ligne retirée se replie avant de disparaître : on attend qu'elle soit partie.
  for (let n = await names.count(); n > 1; n--) {
    await removeLine.last().click();
    await expect(names).toHaveCount(n - 1);
  }
  await names.first().fill("Alice");
  await page.getByRole("button", { name: "Ajouter un joueur" }).click();
  await names.last().fill("Bruno");
  await page.getByRole("button", { name: "C'est parti" }).click();

  // ── Le tour de jeu ──
  const tour = page.getByRole("region", { name: "Tour de jeu" });
  await expect(tour.getByText("C'est à Alice")).toBeVisible();
  await expect(tour.getByText("Manche 1")).toBeVisible();
  await tour.getByRole("button", { name: "Suivant" }).click();
  await expect(tour.getByText("C'est à Bruno")).toBeVisible();
  await tour.getByRole("button", { name: "Suivant" }).click();
  await expect(tour.getByText("C'est à Alice")).toBeVisible();
  await expect(tour.getByText("Manche 2")).toBeVisible();

  // ── La feuille de score du guide, en grand (mode par défaut avec un décompte) ──
  const sheet = page.getByRole("region", { name: "Feuille de score" });
  await sheet.getByLabel("Navires amarrés").fill("9");
  await sheet.getByLabel("Pièces").fill("3");
  await expect(sheet.getByText("Total de Alice")).toBeVisible();
  await sheet.getByRole("group", { name: "Joueur" }).getByRole("button", { name: /Bruno/ }).click();
  await sheet.getByLabel("Contrats remplis").fill("5");
  await sheet.getByRole("button", { name: "Reporter les totaux" }).click();
  await expect(page.getByRole("button", { name: "Taper le total de Alice (12)" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Taper le total de Bruno (5)" })).toBeVisible();

  // ── Annuler le dernier coup, puis le compteur ──
  await page.getByRole("button", { name: /^Annuler / }).click();
  await expect(page.getByRole("button", { name: "Taper le total de Bruno (0)" })).toBeVisible();
  await page.getByRole("group", { name: "Comment on compte ?" }).getByRole("button", { name: "Compteur" }).click();
  await page.getByLabel("Ajouter 1 à Bruno").click();
  await expect(page.getByRole("button", { name: "Taper le total de Bruno (1)" })).toBeVisible();

  // ── Par manche : une case tapée compte pour sa manche ──
  await page.getByRole("group", { name: "Comment on compte ?" }).getByRole("button", { name: "Par manche" }).click();
  const rounds = page.getByRole("region", { name: "Points par manche" });
  await rounds.getByLabel("Manche 2, Bruno").fill("4");
  await rounds.getByLabel("Manche 2, Bruno").press("Enter");
  // La case montrait 1 (le point du compteur, même manche) : 4 en tout.
  await expect(page.getByRole("button", { name: "Taper le total de Bruno (4)" })).toBeVisible();

  // ── Les règles sous la main ──
  await page.getByRole("button", { name: "Règles" }).click();
  const rules = page.getByRole("dialog", { name: "Les règles, sans quitter la partie" });
  await expect(rules.getByRole("heading", { name: "Mon tour" })).toBeVisible();
  await expect(rules.getByRole("link", { name: "Tout le guide « En partie »" })).toBeVisible();
  await page.keyboard.press("Escape");

  // ── Rechargée, la partie reprend où elle en était ──
  await page.reload();
  await page.getByRole("button", { name: "Reprendre" }).click();
  await expect(tour.getByText("Manche 2")).toBeVisible();
  await expect(page.getByRole("button", { name: "Taper le total de Alice (12)" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Taper le total de Bruno (4)" })).toBeVisible();
  // Le mode « par manche » a été gardé ; la feuille garde ses cases.
  await expect(page.getByRole("region", { name: "Points par manche" })).toBeVisible();
  await page.getByRole("group", { name: "Comment on compte ?" }).getByRole("button", { name: "Feuille du guide" }).click();
  await expect(sheet.getByLabel("Navires amarrés")).toHaveValue("9");
  // La partie n'est pas enregistrée : elle deviendrait la « dernière partie »
  // du jeu, dont d'autres parcours reprennent les joueurs (play-flow).
});
