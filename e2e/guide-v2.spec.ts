// Parcours « guide v2 » : un guide au format 2 s'importe, puis on vérifie
// chaque nouveauté de lecture et de jeu :
//   - « Ta partie » : la feuille de réglage s'ouvre sur demande,
//     puis les thèmes hors partie sont grisés (jamais cachés) ;
//   - l'accueil : mécanique signature et « À ne pas confondre » ;
//   - les blocs iconographie et arbre de décision ;
//   - le voile anti-spoiler d'une fiche de campagne ;
//   - la barre « Ma partie » : une fiche hors partie est grisée, avec ce
//     qu'il lui faudrait, et le réglage tient au rechargement ;
//   - « Mes fiches de table » : une fiche épinglée revient dans « En partie » ;
//   - « Comparer » deux factions, puis deux profils ;
//   - « Bien démarrer », badgé hors règles officielles ;
//   - la fiche du jeu : la carte du guide au-dessus des onglets rouvre
//     « Ta partie ».
//
// Le guide importé est e2e/fixtures/guide-v2.json (fictif), le même que
// celui des tests unitaires et du script du skill.

import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { E2E_NIGHT_SHARECODE, E2E_OWNER } from "./global-setup";
import { chooseGuideFile, seededIds } from "./helpers";

const FIXTURE = path.resolve("e2e/fixtures/guide-v2.json");

/** Au moins un « oui » à la soirée E2E : de quoi suggérer un nombre de joueurs. */
async function ensureYesAtNight(nightId: string) {
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  try {
    const cookieId = "e2e-guide-v2-oui";
    const found = await db.participant.findFirst({ where: { nightId, cookieId } });
    if (!found) await db.participant.create({ data: { nightId, cookieId, name: "Oui-v2", rsvp: "YES" } });
  } finally {
    await db.$disconnect();
  }
}

async function importGuide(page: Page, gameId: string) {
  await page.goto(`/library/${gameId}/guide/importer`);
  await chooseGuideFile(page, FIXTURE, "Jeu d'essai v2");
  await page.getByRole("button", { name: /Enregistrer le guide|Remplacer le guide actuel/ }).click();
  await page.waitForURL(`**/library/${gameId}/guide`);
}

test("guide v2 : vue d'ensemble, blocs, spoiler, contexte, épingles, comparer, bien démarrer", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  await page.goto("/parties/nouvelle");
  const href = await page.getByRole("link", { name: /E2E Catan/ }).first().getAttribute("href");
  const gameId = new URL(href ?? "", page.url()).searchParams.get("jeu")!;
  const base = `/library/${gameId}/guide`;

  await importGuide(page, gameId);

  // ── « Ta partie » : la configuration se déclenche sur demande ──
  const sheet = page.getByRole("dialog", { name: "Ta partie" });
  await expect(sheet).toHaveCount(0);
  await page.getByRole("region", { name: "Ma partie" }).getByRole("button", { name: /Ma partie/ }).click();
  await expect(sheet).toBeVisible();
  await sheet.getByRole("group", { name: "Nombre de joueurs" }).getByRole("button", { name: "2", exact: true }).click();
  await sheet.getByRole("group", { name: "Mode de jeu" }).getByRole("button", { name: "Compétitif" }).click();
  // Haute Mer n'est pas cochée : le module reste dans la boîte.
  await sheet.getByRole("button", { name: "Voir mes règles" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Ma partie" }).getByText("2 joueurs · Compétitif · jeu de base seul"),
  ).toBeVisible();
  // Le thème du module est grisé, toujours cliquable ; Actions l'est en partie.
  await expect(page.getByRole("link", { name: /Hors partie Haute Mer Module Haute Mer non sorti/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Actions 2 fiches sur 3 pour toi/ })).toBeVisible();
  // Réglée une fois : la feuille ne revient pas.
  await page.reload();
  await expect(page.getByRole("region", { name: "Ma partie" })).toBeVisible();
  await expect(sheet).toHaveCount(0);
  // La fiche du jeu résume la partie réglée (même cookie que le guide).
  await page.goto(`/library/${gameId}`);
  await expect(
    page.getByRole("link", { name: "Ma partie · 2 joueurs · Compétitif · jeu de base seul Régler" }),
  ).toBeVisible();
  await page.goto(base);

  // ── Vue d'ensemble ──
  await expect(page.getByText("La mécanique signature")).toBeVisible();
  const confondre = page.getByRole("region", { name: "À ne pas confondre" });
  await expect(confondre.getByText("Amarrer", { exact: true })).toBeVisible();
  await expect(confondre.getByText("Mouiller", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /La mécanique signature/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Amarrer un navire" })).toBeVisible();

  // ── Arbre de décision (détail) et iconographie ──
  await page.goto(`${base}/fiche/amarrer?vue=detail`);
  await expect(page.getByText("Le quai visé est occupé")).toBeVisible();
  await expect(page.getByText("Le navire occupant est le tien")).toBeVisible();
  await page.goto(`${base}/fiche/symboles`);
  await expect(page.getByRole("list", { name: "Symboles" }).getByText("Ancre")).toBeVisible();

  // ── Anti-spoiler : le détail est voilé, l'essentiel non ──
  await page.goto(`${base}/fiche/kraken?vue=detail`);
  await expect(page.getByText("Secret de campagne")).toHaveCount(0);
  await page.getByRole("button", { name: "Révéler le détail (contenu de scénario / campagne)" }).click();
  await expect(page.getByText(/Secret de campagne/)).toBeVisible();

  // ── Barre « Ma partie » : on change à la volée ──
  await page.goto(`${base}/theme/actions`);
  const bar = page.getByRole("region", { name: "Ma partie" });
  await bar.getByRole("button", { name: /Ma partie/ }).click();
  await bar.getByRole("group", { name: "Mode" }).getByRole("button", { name: "Tous", exact: true }).click();
  await expect(bar.getByText("2 joueurs · jeu de base seul")).toBeVisible();
  // La fiche solo reste listée, grisée, avec ce qu'il lui faudrait.
  const duel = page.getByRole("link", { name: /Duel contre l'automate/ });
  await expect(duel).toBeVisible();
  await expect(duel.getByText("Hors partie · seulement à 1 joueur")).toBeVisible();
  // Le module Haute Mer est resté dans la boîte : sa fiche le dit, et reste lisible.
  await page.goto(`${base}/fiche/kraken`);
  await expect(page.getByText("Ne s'applique pas sans le module Haute Mer")).toBeVisible();
  // Un bloc réservé à 4 joueurs est atténué dans une fiche par ailleurs utile.
  await page.goto(`${base}/fiche/amarrer`);
  await expect(page.getByText("Ne s'applique pas à 2 joueurs")).toBeVisible();
  // Le réglage tient au rechargement (cookie du guide).
  await page.reload();
  await expect(page.getByRole("region", { name: "Ma partie" }).getByText(/2 joueurs/)).toBeVisible();
  // Effacer rend toutes les règles.
  await page.getByRole("button", { name: "Effacer les réglages de ma partie" }).click();
  await expect(page.getByText("Ne s'applique pas à 2 joueurs")).toHaveCount(0);

  // Anciennes épingles conservées en stockage, plus aucune commande UI.
  const pinsKey = `mpg-guide-epingles:${base}`;
  await page.evaluate(key => localStorage.setItem(key, JSON.stringify(["amarrer"])), pinsKey);
  await expect(page.getByRole("button", { name: /Épingler|Épinglée/ })).toHaveCount(0);
  await page.goto(`${base}/partie`);
  await expect(page.getByRole("region", { name: "Mes fiches de table" })).toHaveCount(0);
  const access = page.getByRole("region", { name: "Accès rapides", exact: true });
  await expect(access.getByRole("link", { name: "Mon tour" })).toBeVisible();
  await page.reload();
  expect(await page.evaluate(key => localStorage.getItem(key), pinsKey)).toBe(JSON.stringify(["amarrer"]));
  await expect(page.getByRole("heading", { name: "Mon tour" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Rechercher dans le guide" }).fill("Amarrer");
  await page.getByRole("button", { name: "Chercher" }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get("q") === "Amarrer" && url.searchParams.get("depuis") === "partie");
  await page.getByRole("link", { name: /Amarrer un navire/ }).first().click();
  await expect(page).toHaveURL(/depuis=partie/);
  // Lecture alignée à la grille du guide, même en provenance d'une recherche.
  for (const [width, height] of [[320, 671], [2048, 1035]]) {
    await page.setViewportSize({ width, height });
    const article = page.getByRole("article");
    const rail = page.getByRole("region", { name: "Accès rapides", exact: true });
    const shell = page.locator("[data-guide-shell=fiche]");
    const ab = await article.boundingBox(), rb = await rail.boundingBox(), sb = await shell.boundingBox();
    expect(ab && rb && sb).toBeTruthy();
    expect(ab!.width).toBeLessThanOrEqual(832);
    if (width > 1000) {
      expect(rb!.x).toBeCloseTo(sb!.x, 0);
      expect(ab!.x).toBeGreaterThanOrEqual(rb!.x + rb!.width);
      expect(ab!.y).toBeCloseTo(rb!.y, 0);
    } else {
      expect(ab!.x).toBeCloseTo(sb!.x, 0);
      expect(rb!.y).toBeGreaterThanOrEqual(ab!.y + ab!.height);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({path: `test-results/fiche-regle-${width}.png`, animations: "disabled"});
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("link", { name: "Retour aux résultats" }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get("q") === "Amarrer" && url.searchParams.get("depuis") === "partie");

  // ── Comparer deux factions, puis deux profils ──
  await page.goto(base);
  await page.getByRole("link", { name: /Comparer deux (factions|camps)/ }).click();
  await expect(page.getByRole("region", { name: "Corail" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Écume" })).toBeVisible();
  await page.getByRole("link", { name: "Capitaines" }).click();
  await expect(page.getByRole("region", { name: "Capitaine Ardent" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Capitaine Brume" })).toBeVisible();
  // La synthèse ne se compare pas.
  await expect(page.getByRole("option", { name: "Capitaines — Synthèse" })).toHaveCount(0);

  // ── Bien démarrer ──
  await page.getByRole("link", { name: "Bien démarrer" }).click();
  await expect(page.getByText("Aide au démarrage — hors règles officielles")).toBeVisible();
  await expect(page.getByText("Accumuler des pièces sans jamais amarrer.")).toBeVisible();

  // ── Fiche du jeu : le guide au-dessus des onglets, « Régler » rouvre la feuille ──
  await page.goto(`/library/${gameId}`);
  await page.getByRole("link", { name: "Ma partie Régler" }).click();
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(page).not.toHaveURL(/regler=1/);

  // ── Invité de la soirée : « Ta partie » propose le nombre de la soirée ──
  const { nightId } = await seededIds();
  await ensureYesAtNight(nightId);
  const guest = await browser.newContext();
  const guestPage = await guest.newPage();
  // L'invité rejoint la soirée (pour pouvoir dire qu'il connaît les règles).
  await guestPage.goto(`/n/${E2E_NIGHT_SHARECODE}`);
  await guestPage.getByPlaceholder("Ton prénom").fill(`Chemin ${Date.now() % 100000}`);
  await guestPage.getByRole("button", { name: "Rejoindre la soirée" }).click();
  // Les jeux s'affichent une fois la présence donnée.
  await guestPage.getByRole("button", { name: "Oui", exact: true }).click();
  // Sur la soirée, le jeu à guide propose « Apprendre le jeu ».
  await expect(guestPage.getByRole("link", { name: "Apprendre le jeu" }).first()).toBeVisible();

  await guestPage.goto(`/n/${E2E_NIGHT_SHARECODE}/jeux/${gameId}/guide`);
  const guestSheet = guestPage.getByRole("dialog", { name: "Ta partie" });
  await expect(guestSheet).toHaveCount(0);
  await guestPage.getByRole("region", { name: "Ma partie" }).getByRole("button", { name: /Ma partie/ }).click();
  await expect(guestSheet).toBeVisible();
  await expect(
    guestSheet.getByText(/D'après la soirée « Soirée E2E » : \d+ oui \+ l'organisateur/),
  ).toBeVisible();
  await guestSheet.getByRole("button", { name: "Toutes les règles, sans filtre" }).click();

  // Au bout du chemin, l'invité peut le dire à l'hôte.
  await guestPage.goto(`/n/${E2E_NIGHT_SHARECODE}/jeux/${gameId}/guide/chemin/c1`);
  const bravo = guestPage.getByRole("heading", { name: /Bravo/ });
  // Le bouton actif de l'étape en cours (une réponse reste désactivée tant
  // que la carte n'est pas retournée).
  const step = guestPage.locator("button:enabled", {
    hasText: /^(C'est parti !|J'ai compris|Noté !.*|Étape suivante|Retourner la carte|Pas tout à fait.*|Terminer le chapitre|Question suivante)$/,
  });
  for (let i = 0; i < 20 && !(await bravo.isVisible()); i++) {
    await step.first().click();
  }
  await expect(bravo).toBeVisible();
  await guestPage.getByRole("button", { name: "Dire à l'hôte que je connais les règles" }).click();
  await expect(guestPage.getByText("L'hôte sait que tu connais les règles.")).toBeVisible();
  await guest.close();
});
