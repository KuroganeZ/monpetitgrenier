import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { loginAsOwner } from "./helpers";
import { parisYear } from "../src/lib/challenges";

test("J4 : synthèse réelle, filtres des défis et rétro à feuilleter", async ({ page, context, request }, testInfo) => {
  test.setTimeout(150_000);
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const suffix = randomUUID().slice(0, 7);
  const game = await db.game.create({ data: { name: `Épopée ${suffix} · jeu au titre volontairement très long`, slug: randomUUID(), minPlayers: 1, maxPlayers: 4 } });
  const second = await db.game.create({ data: { name: `Découverte ${suffix}`, slug: randomUUID(), minPlayers: 2, maxPlayers: 4 } });
  const outside = await db.game.create({ data: { name: `Extérieur ${suffix}`, slug: randomUUID(), minPlayers: 1, maxPlayers: 4, journalKey: `exterieur ${suffix}`, partedAt: new Date() } });
  const player = await db.player.create({ data: { name: `Prêt ${suffix}`, nameKey: `pret ${suffix}` } });
  const now = new Date();
  const year = parisYear(now);
  // Date médiane quatre mois avant : indépendamment du jour/heure du test.
  const earlier = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 4, 15, 12));
  try {
    for (const route of ["/bilan", "/defis", `/retro/${year}`]) {
      const response = await request.get(route, { maxRedirects: 0 });
      expect(response.status()).toBeGreaterThanOrEqual(300);
      expect(response.status()).toBeLessThan(400);
    }
    await loginAsOwner(page);
    await context.addCookies([{ name: "mpg_theme", value: "system", url: testInfo.project.use.baseURL! }]);
    const total = page.locator("[data-bilan-metrics] > div").first().locator("dd").first();
    const distinct = page.locator("[data-bilan-metrics] > div").nth(2).locator("dd").first();
    const collectionBefore = await db.game.findMany({ where: { parentGameId: null, partedAt: null, journalKey: null }, select: { playedBefore: true, personalNote: { select: { rating: true } }, _count: { select: { plays: true } } } });
    const unratedBefore = collectionBefore.filter(g => (g.playedBefore || g._count.plays > 0) && g.personalNote?.rating == null).length;
    await page.goto("/bilan?periode=6");
    const sixBefore = Number(await total.innerText());
    const sixDistinctBefore = Number(await distinct.innerText());
    await page.goto("/bilan?periode=3");
    const threeBefore = Number(await total.innerText());
    const threeDistinctBefore = Number(await distinct.innerText());
    // Contrat : deux durées réelles (1h et 2h) et une durée inconnue,
    // plus une partie vieille de quatre mois et une partie hors collection.
    // Le journal compte les cinq ; les pistes de notation ne comptent que les deux jeux possédés.
    await db.play.createMany({ data: [
      { gameId: game.id, playedAt: now, durationSeconds: 3600 },
      { gameId: game.id, playedAt: now, durationSeconds: null },
      { gameId: game.id, playedAt: now, durationSeconds: 7200 },
      { gameId: second.id, playedAt: earlier, durationSeconds: null },
      { gameId: outside.id, playedAt: now, durationSeconds: null, context: "EXTERIEUR" },
    ] });
    await db.loan.create({ data: { gameId: second.id, playerId: player.id, lentAt: new Date(now.getTime() - 35 * 86400000) } });
    const expectedMeasured = async () => {
      const plays = await db.play.findMany({ select: { playedAt: true, durationSeconds: true } });
      const fmt = new Intl.DateTimeFormat("fr-CA", { year: "numeric", month: "2-digit", timeZone: "Europe/Paris" });
      const current = fmt.format(now);
      const previous = fmt.format(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 15)));
      return plays.filter(p => {
        const key = fmt.format(p.playedAt);
        return key >= previous && key <= current && p.playedAt <= new Date() && p.durationSeconds !== null;
      }).length;
    };
    const noOverflow = async () => await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    const audit = async () => {
      await page.waitForLoadState("networkidle");
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(violations, JSON.stringify(violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) })))).toEqual([]);
    };
    for (const [width, height] of [[320,680],[390,844],[1440,1000]]) {
      await page.setViewportSize({ width, height });
      for (const colorScheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        await page.goto("/bilan?periode=6");
        await expect(total).toHaveText(String(sixBefore + 5));
        await expect(distinct).toHaveText(String(sixDistinctBefore + 3));
        await expect(page.getByRole("heading", { name: `${unratedBefore + 2} jeux joués, sans note`, exact: true })).toBeVisible();
        await expect(page.getByRole("img", { name: /^Parties par mois/ })).toBeVisible();
        await expect(page.getByRole("link", { name: "Voir les prêts anciens", exact: true })).toHaveAttribute("href", "/listes?retard=1");
        await noOverflow();
        if (width === 390) await audit();
        if (width === 390 || width === 1440) await page.screenshot({ path: testInfo.outputPath(`bilan-${width}-${colorScheme}.png`), animations: "disabled" });
        await page.getByRole("link", { name: "3 derniers mois", exact: true }).click();
        await expect(total).toHaveText(String(threeBefore + 4));
        await expect(distinct).toHaveText(String(threeDistinctBefore + 2));
        await expect(page.locator("[data-bilan-metrics] > div").nth(1)).toContainText(`${await expectedMeasured()} sur ${threeBefore + 4}`);
        await page.getByRole("link", { name: `Année ${year}`, exact: true }).click();
        const parisMonth = Number(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", month: "numeric" }).format(now));
        await expect(page.locator("[data-bilan-month]")).toHaveCount(parisMonth);
        await noOverflow();
        await page.goto("/defis");
        const summary = page.getByRole("progressbar", { name: "Défis terminés", exact: true });
        const count = Number(await summary.getAttribute("aria-valuemax"));
        const done = Number(await summary.getAttribute("aria-valuenow"));
        await expect(page.locator('[aria-label^="Avancement :"]')).toHaveCount(count);
        await noOverflow();
        if (width === 390) await audit();
        if (width === 390 || width === 1440) await page.screenshot({ path: testInfo.outputPath(`defis-${width}-${colorScheme}.png`), animations: "disabled" });
        await page.getByRole("link", { name: /^Terminés/ }).click();
        await expect(page.locator('[aria-label^="Avancement :"]')).toHaveCount(done);
        await page.getByRole("link", { name: /^En cours/ }).click();
        await expect(page.locator('[aria-label^="Avancement :"]')).toHaveCount(count - done);
        await page.goto(`/retro/${year}`);
        const story = page.locator("[data-retro-stage]");
        const firstCard = await story.getByRole("article").getAttribute("aria-label");
        await expect(story.getByRole("article")).toBeVisible();
        await expect(page.getByRole("button", { name: "Carte précédente" })).toBeDisabled();
        await expect(page.getByRole("button", { name: "Partager", exact: true })).toBeVisible();
        await noOverflow();
        if (width === 390) {
          await expect(page.getByRole("button", { name: "Carte suivante" })).toBeInViewport({ ratio: 1 });
          await expect(page.getByRole("button", { name: "Carte précédente" })).toBeInViewport({ ratio: 1 });
          await audit();
        }
        if (width === 390 || width === 1440) await page.screenshot({ path: testInfo.outputPath(`retro-${width}-${colorScheme}.png`), animations: "disabled" });
        await page.getByRole("button", { name: "Carte suivante" }).click();
        await expect(story.getByRole("article")).not.toHaveAttribute("aria-label", firstCard!);
        await expect(story.getByRole("article", { name: /^Le jeu de l'année/ })).toBeVisible();
        await noOverflow();
        if (width === 390) await audit();
        await page.keyboard.press("ArrowLeft");
        await expect(story.getByRole("article")).toHaveAttribute("aria-label", firstCard!);
      }
    }
    await page.goto(`/history?jeu=${outside.id}`);
    await expect(page.getByRole("button", { name: new RegExp(`Détail : ${outside.name}`) })).toBeVisible();
    // Même sans préférence de mouvement réduit, aucune avance automatique.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(`/retro/${year}`);
    const label = await page.locator("[data-retro-stage] article").getAttribute("aria-label");
    await page.waitForTimeout(6700); // L'ancien mode changeait après 6500 ms.
    await expect(page.locator("[data-retro-stage] article")).toHaveAttribute("aria-label", label!);
  } finally {
    await db.game.deleteMany({ where: { id: { in: [game.id, second.id, outside.id] } } });
    await db.player.delete({ where: { id: player.id } });
    await db.$disconnect();
  }
});
