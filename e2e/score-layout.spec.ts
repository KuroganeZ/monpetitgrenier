import { expect, test, type Page, type Locator } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { loginAsOwner } from "./helpers";

test.use({ hasTouch: false, isMobile: false, deviceScaleFactor: 1 });

async function targetsFit(row: Locator, controls: Locator[]) {
  const box = await row.boundingBox();
  expect(box).toBeTruthy();
  const rects = await Promise.all(controls.map(c => c.boundingBox()));
  for (const rect of rects) {
    expect(rect).toBeTruthy();
    expect(rect!.height).toBeGreaterThanOrEqual(44);
    expect(rect!.width).toBeGreaterThanOrEqual(44);
    expect(rect!.x).toBeGreaterThanOrEqual(box!.x - 1);
    expect(rect!.x + rect!.width).toBeLessThanOrEqual(box!.x + box!.width + 1);
  }
  for (let i = 1; i < rects.length; i++) expect(rects[i]!.x).toBeGreaterThanOrEqual(rects[i - 1]!.x + rects[i - 1]!.width - 1);
}

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
}

test("écran de table : reprise volontaire, commandes tactiles, égalité, vérification et sauvegarde unique", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const slug = randomUUID();
  const game = await db.game.create({ data: { name: "R16 Table fictive", slug, minPlayers: 2, maxPlayers: 4 } });
  const suffix = slug.slice(0, 5);
  const [a, b, c] = ["Alex", "Noa", "Lou-avec-un-nom-très-long"].map(n => n + suffix);
  const key = `mpg:partie-en-cours:${game.id}`;
  const route = `/parties/en-cours?jeu=${game.id}`;
  try {
    await loginAsOwner(page);
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
    await page.goto(route + "&reprendre=1");
    await expect(page.getByRole("button", { name: "C'est parti" })).toBeVisible();

    // Le lien de reprise sans brouillon (ou avec une donnée invalide) ne
    // démarre aucune partie et n'efface rien.
    const malformed = JSON.stringify({ lines: [{ score: 9 }], direction: "HIGHEST" });
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, malformed]);
    await page.reload();
    await expect(page.getByRole("button", { name: "C'est parti" })).toBeVisible();
    expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe(malformed);

    const draft = { direction: "HIGHEST", lines: [{ key: "a", name: a, score: 19 }, { key: "b", name: b, score: 19 }, { key: "c", name: c, score: 13 }],
      turn: { index: 2, first: 0, round: 2 }, startedAt: new Date().toISOString(), clock: { accumulated: 16000, since: null }, mode: "compteur", events: [] };
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(draft)]);
    await page.goto(route);
    await expect(page.getByRole("button", { name: "Reprendre", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "C'est parti" })).toBeVisible();

    await page.goto(route + "&reprendre=1");
    const table = page.locator('[aria-label="Scores de la table"]');
    const first = table.locator('[data-score-player="a"]');
    const second = table.locator('[data-score-player="b"]');
    const third = table.locator('[data-score-player="c"]');
    await expect(third).toHaveAttribute("data-current-turn", "true");
    await expect(first.getByLabel(`Rang de ${a} : 1`)).toBeVisible();
    await expect(second.getByLabel(`Rang de ${b} : 1`)).toBeVisible();
    await expect(third.getByLabel(`Rang de ${c} : 3`)).toBeVisible();
    await expect(table.locator('[data-leader="true"]')).toHaveCount(0);

    for (const width of [320, 390, 1440, 2048]) {
      await page.setViewportSize({ width, height: 900 });
      await noOverflow(page);
      await targetsFit(first, [first.getByRole("button", { name: `Retirer 1 à ${a}` }), first.getByRole("button", { name: `Taper le total de ${a} (19)` }), first.getByRole("button", { name: `Ajouter 1 à ${a}` })]);
      const summary = page.getByRole("region", { name: "Classement provisoire" });
      if (width >= 1280) await expect(summary).toBeVisible();
      else await expect(summary).toHaveCount(0);
      if (width === 390 || width === 1440) {
        await page.evaluate(() => scrollTo(0, 0));
        await page.screenshot({ path: testInfo.outputPath(`score-table-${width}.png`), animations: "disabled" });
      }
    }

    // Pas de déplacement de la ligne ni de confusion entre meneur et tour.
    await page.getByRole("button", { name: `Ajouter 1 à ${a}` }).click();
    await expect(first).toHaveAttribute("data-leader", "true");
    await expect(third).toHaveAttribute("data-current-turn", "true");
    await page.getByRole("button", { name: /^Annuler / }).click();
    await expect(first.getByRole("button", { name: `Taper le total de ${a} (19)` })).toBeVisible();
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
    await noOverflow(page);
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: testInfo.outputPath("score-table-dark.png"), animations: "disabled" });

    await page.getByRole("button", { name: "Terminer la partie" }).click();
    await expect(page.getByRole("heading", { name: "Vérifier le résultat" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Vérifier le résultat" })).toContainText("à égalité");
    await page.getByRole("button", { name: "On continue" }).click();
    await expect(page.getByRole("button", { name: "Relancer", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Relancer", exact: true }).click();
    await page.getByRole("button", { name: "Terminer la partie" }).click();
    await page.getByRole("button", { name: "On continue" }).click();
    await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Terminer la partie" }).click();
    await page.getByRole("button", { name: "Enregistrer", exact: true }).dblclick();
    const result = page.getByRole("dialog", { name: /Résultat de la partie/ });
    await expect(result).toBeVisible();
    await expect(result.getByLabel(`Rang de ${a} : 1`)).toBeVisible();
    await expect(result.getByLabel(`Rang de ${b} : 1`)).toBeVisible();
    await expect(result.getByLabel(`Rang de ${c} : 3`)).toBeVisible();
    const plays = await db.play.findMany({ where: { gameId: game.id }, include: { scores: { include: { player: true } } } });
    expect(plays).toHaveLength(1);
    expect(plays[0].scores.map(s => [s.player.name, s.score, s.won])).toEqual(expect.arrayContaining([[a, 19, true], [b, 19, true], [c, 13, false]]));
    expect(await page.evaluate(k => localStorage.getItem(k), key)).toBeNull();
    await result.getByRole("button", { name: "Voir le carnet" }).click();
    await page.waitForURL(/onglet=parties/);
  } finally {
    await db.game.delete({ where: { id: game.id } });
    await db.player.deleteMany({ where: { name: { in: [a, b, c] } } });
    await db.$disconnect();
  }
});

test("saisie terminée : noms et scores sans chevauchement, plus bas et score facultatif", async ({ page }, testInfo) => {
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const slug = randomUUID();
  const game = await db.game.create({ data: { name: "R16 Résultat fictif", slug, scoreDirection: "LOWEST", minPlayers: 2, maxPlayers: 4 } });
  const suffix = slug.slice(0, 5);
  const [a, b, c] = ["Alex", "Noa", "Lou"].map(n => n + suffix);
  try {
    await loginAsOwner(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/parties/nouvelle?jeu=${game.id}`);
    const names = page.getByLabel("Prénom du joueur");
    await names.first().fill(a);
    await page.getByLabel(`Score de ${a}`).fill("-3");
    await page.getByRole("button", { name: "Ajouter un joueur", exact: true }).click();
    await names.last().fill(b);
    await page.getByLabel(`Score de ${b}`).fill("-3");
    await page.getByRole("button", { name: "Ajouter un joueur", exact: true }).click();
    await names.last().fill(c);
    // Le score non chiffré est autorisé par le modèle existant.
    const first = page.locator("[data-score-player]").first();
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await noOverflow(page);
      await targetsFit(first, [first.getByRole("button", { name: `Retirer un point à ${a}` }), first.getByLabel(`Score de ${a}`), first.getByRole("button", { name: `Ajouter un point à ${a}` })]);
      await expect(first.getByLabel(`Rang de ${a} : 1`)).toBeVisible();
      if (width === 390 || width === 1440) {
        await page.evaluate(() => scrollTo(0, 0));
        await page.screenshot({ path: testInfo.outputPath(`score-finished-${width}.png`), animations: "disabled" });
      }
    }
    await page.getByRole("button", { name: "Enregistrer la partie", exact: true }).click();
    const result = page.getByRole("dialog", { name: /Résultat de la partie/ });
    await expect(result).toBeVisible();
    await expect(result.getByLabel(`Rang de ${a} : 1`)).toBeVisible();
    await expect(result.getByLabel(`Rang de ${b} : 1`)).toBeVisible();
    const plays = await db.play.findMany({ where: { gameId: game.id }, include: { scores: { include: { player: true } } } });
    expect(plays).toHaveLength(1);
    expect(plays[0].scores.map(s => [s.player.name, s.score, s.won])).toEqual(expect.arrayContaining([[a, -3, true], [b, -3, true], [c, null, false]]));
    await result.getByRole("button", { name: "Voir le carnet" }).click();
    await page.waitForURL(/onglet=parties/);
  } finally {
    await db.game.delete({ where: { id: game.id } });
    await db.player.deleteMany({ where: { name: { in: [a, b, c] } } });
    await db.$disconnect();
  }
});
