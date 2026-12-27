import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { loginAsOwner } from "./helpers";
import { E2E_OWNER } from "./global-setup";

for (const width of [360, 1280]) {
  test(`À explorer bientôt : marqueur, menu, intentions et données intactes (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
    const owner = await db.user.findUniqueOrThrow({ where: { email: E2E_OWNER.email } });
    const name = `Focus ${randomUUID().slice(0, 8)}`;
    const game = await db.game.create({ data: {
      name, slug: randomUUID(), minPlayers: 1, maxPlayers: 4, playedBefore: true,
      personalNote: { create: { userId: owner.id, rating: 7, comment: "Préserver" } },
    } });
    const trigger = page.getByRole("button", { name: new RegExp(`^À explorer bientôt : ${name} —`) });
    const play = page.getByRole("button", { name: `Jouer bientôt : ${name}` });
    const learn = page.getByRole("button", { name: `Apprendre bientôt : ${name}` });
    const popup = page.locator("[data-focus-popup]");
    const open = async () => {
      if (width === 360) await trigger.tap();
      else {
        await trigger.focus();
        await trigger.press("Enter");
      }
      await expect(popup).toBeVisible();
    };
    const close = async () => {
      if (width === 360) await popup.getByRole("button", { name: "Terminé" }).tap();
      else {
        await page.keyboard.press("Escape");
        await expect(trigger).toBeFocused();
      }
      await expect(popup).toBeHidden();
    };
    try {
      await loginAsOwner(page);
      await page.goto(`/library/${game.id}`);
      await page.waitForLoadState("networkidle");
      await expect(trigger).toHaveCount(1);
      await expect(trigger).toHaveAttribute("data-focus-state", "none");
      await expect(play).toHaveCount(0);
      await open();
      await expect(play).toHaveAttribute("aria-pressed", "false");
      await play.click();
      await expect(play).toHaveAttribute("aria-pressed", "true");
      await expect(trigger).toHaveAttribute("data-focus-state", "play");
      await expect(learn).toHaveAttribute("aria-pressed", "false");
      await learn.click();
      await expect(learn).toHaveAttribute("aria-pressed", "true");
      await expect(trigger).toHaveAttribute("data-focus-state", "both");
      await close();
      await page.reload();
      await expect(trigger).toHaveAttribute("data-focus-state", "both");
      await expect(trigger).toHaveAccessibleName(new RegExp("Jouer et apprendre"));
      await open();
      await expect(play).toHaveAttribute("aria-pressed", "true");
      await expect(learn).toHaveAttribute("aria-pressed", "true");
      await close();

      await page.goto("/");
      await expect(page.getByRole("region", { name: "À ressortir", exact: true })).toHaveCount(0);
      await expect(page.getByRole("region", { name: "À explorer bientôt", exact: true })).toBeVisible();
      await page.getByRole("combobox", { name: "Étagère" }).selectOption("bientot");
      await expect(page).toHaveURL(/rayon=bientot/);
      const intents = page.getByRole("navigation", { name: "Intentions à explorer" });
      await intents.getByRole("link", { name: /^Jouer/ }).click();
      await expect(page).toHaveURL(/rayon=bientot-jouer/);
      const covers = page.locator(`[data-selection-root] [data-cover-id="${game.id}"]`);
      await expect(covers).toBeVisible();
      await expect(covers.locator("button")).toHaveCount(0);
      const card = page.locator(`[data-selection-root] [data-game-card="${game.id}"]`);
      await expect(card.locator("[data-focus-trigger]")).toHaveCount(1);
      const initialUrl = page.url();
      await open();
      expect(page.url()).toBe(initialUrl);
      await play.click();
      await expect(covers).toHaveCount(0);
      await intents.getByRole("link", { name: /^Apprendre/ }).click();
      await expect(page).toHaveURL(/rayon=bientot-apprendre/);
      await expect(covers).toBeVisible();
      await expect(trigger).toHaveAttribute("data-focus-state", "learn");
      await open();
      const bounds = await popup.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
      await learn.click();
      await expect(covers).toHaveCount(0);

      await page.goto(`/?q=${encodeURIComponent(name)}`);
      await expect(covers).toBeVisible();
      await expect(trigger).toHaveAttribute("data-focus-state", "none");
      await open();
      await expect(play).toHaveAttribute("aria-pressed", "false");
      await expect(learn).toHaveAttribute("aria-pressed", "false");
      // Un toucher ailleurs ferme le menu, sans ouvrir la fiche.
      await page.getByRole("heading", { level: 1 }).click();
      await expect(popup).toBeHidden();
      await expect(page).toHaveURL(/[?&]q=/);
      await page.getByRole("button", { name: "Sélectionner" }).click();
      await expect(card.locator("[data-cover-action]")).toBeHidden();
      await covers.click();
      await expect(page.getByText("1 jeu sélectionné").first()).toBeVisible();
      expect(await db.personalGameNote.findUnique({ where: { gameId: game.id } })).toMatchObject({ rating: 7, comment: "Préserver" });
      expect(await db.game.findUnique({ where: { id: game.id } })).toMatchObject({ playedBefore: true });
    } finally {
      await db.game.delete({ where: { id: game.id } });
      await db.$disconnect();
    }
  });
}

test.describe("largeur de bureau et points de rupture", () => {
  test.use({ hasTouch: false, isMobile: false, deviceScaleFactor: 1 });
  test("ludothèque : utilise la largeur sans étirer les boîtes, de 360 à 2048 px", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const owner = await db.user.findUniqueOrThrow({ where: { email: E2E_OWNER.email } });
  const games = await Promise.all(["Éclipse de test", "Mage de test"].map(name => db.game.create({ data: {
    name, slug: randomUUID(), minPlayers: 2, maxPlayers: 5, durationMin: 60, durationMax: 90, complexity: 3.8,
    focusPlans: { create: { ownerId: owner.id, play: true, learn: true } },
  } })));
  try {
    await loginAsOwner(page);
    for (const width of [320, 360, 390, 768, 1280, 1440, 1920, 2048, 2560]) {
      await page.setViewportSize({ width, height: width === 2048 ? 671 : width === 320 ? 720 : 1000 });
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      const shelf = page.getByRole("region", { name: "À explorer bientôt", exact: true });
      await expect(shelf).toBeVisible();
      await expect(page.getByRole("region", { name: "La table", exact: true })).toHaveCount(0);
      const catalogue = page.locator("[data-library-catalogue]");
      const cover = catalogue.locator(`[data-game-card="${games[0].id}"]`);
      await expect(cover.locator("[data-focus-trigger]")).toHaveAttribute("data-focus-state", "both");
      const cardRect = await cover.boundingBox();
      const markerRect = await cover.locator("[data-focus-trigger]").boundingBox();
      const shelfRect = await shelf.boundingBox();
      const catalogueRect = await catalogue.boundingBox();
      const mainRect = await page.locator("#contenu").boundingBox();
      const headerRect = await page.locator(".mpg-owner > header > div").boundingBox();
      expect(cardRect && markerRect && shelfRect && catalogueRect && mainRect && headerRect).toBeTruthy();
      expect(markerRect!.y).toBeGreaterThanOrEqual(cardRect!.y);
      expect(markerRect!.y + markerRect!.height).toBeLessThan(cardRect!.y + cardRect!.height / 2);
      expect(markerRect!.height).toBeGreaterThanOrEqual(44);
      const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
      expect(scroll).toBeLessThanOrEqual(client + 1);
      if (width >= 1280) {
        expect(shelfRect!.x).toBeGreaterThan(catalogueRect!.x + catalogueRect!.width - 1);
        expect(shelfRect!.width).toBeGreaterThanOrEqual(245 - 1);
        expect(shelfRect!.width).toBeLessThanOrEqual(331);
        expect(Math.abs(shelfRect!.y - catalogueRect!.y)).toBeLessThan(4);
        await expect(shelf.locator(`[data-library-explore-game="${games[0].id}"] [data-focus-trigger]`)).toHaveAttribute("data-focus-state", "both");
        const panelTitle = await shelf.locator(`[data-library-explore-game="${games[0].id}"] strong`).boundingBox();
        expect(panelTitle!.width).toBeGreaterThanOrEqual(100);
      } else {
        expect(shelfRect!.y + shelfRect!.height).toBeLessThan(catalogueRect!.y + 1);
        expect(shelfRect!.height).toBeLessThanOrEqual(56);
        await expect(shelf.locator("[data-library-explore-game]")).toHaveCount(0);
      }
      if (width >= 1920) {
        expect(mainRect!.width).toBeGreaterThan(1600);
        expect(mainRect!.x).toBeGreaterThan(headerRect!.x + 180);
        expect(Math.abs(mainRect!.x + mainRect!.width - (headerRect!.x + headerRect!.width - 32))).toBeLessThan(4);
      }
      const grid = page.locator(".library-grid").first();
      const trackWidths = await grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").map(parseFloat));
      console.log(`Catalogue ${width}px rail : ${trackWidths.length} pistes ${trackWidths.join(", ")} px ; catalogue ${catalogueRect!.width}px / panneau ${shelfRect!.width}px`);
      expect(trackWidths.length).toBeGreaterThanOrEqual(width <= 390 ? 2 : width === 768 ? 3 : width === 1280 ? 3 : width === 1440 ? 4 : 5);
      // Ni boîtes miniatures, ni boîtes étirées pour combler la grille en
      // desktop. Les mêmes critères s'appliquent avec ou sans le rail.
      if (width >= 1280) {
        expect(Math.min(...trackWidths)).toBeGreaterThanOrEqual(163);
        expect(Math.max(...trackWidths)).toBeLessThanOrEqual(230);
      }
      await page.screenshot({ path: testInfo.outputPath(`focus-layout-${width}.png`), animations: "disabled" });
      if (width === 1440) {
        const toTop = page.getByRole("button", { name: "Navigation PC : en haut" });
        await toTop.click();
        await expect(page.locator(".mpg-owner")).toHaveAttribute("data-desktop-nav", "top");
        await expect.poll(() => grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length)).toBeGreaterThanOrEqual(trackWidths.length + 1);
        const topWidths = await grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").map(parseFloat));
        console.log(`Catalogue ${width}px haut : ${topWidths.length} pistes ${topWidths.join(", ")} px ; catalogue ${(await catalogue.boundingBox())!.width}px / panneau ${(await shelf.boundingBox())!.width}px`);
        expect(Math.min(...topWidths)).toBeGreaterThanOrEqual(163);
        expect(Math.max(...topWidths)).toBeLessThanOrEqual(230);
        await page.screenshot({ path: testInfo.outputPath("focus-layout-1440-top.png"), animations: "disabled" });
        await page.getByRole("button", { name: "Navigation PC : rail" }).click();
        await expect(page.locator(".mpg-owner")).toHaveAttribute("data-desktop-nav", "rail");
        await expect.poll(() => grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length)).toBe(trackWidths.length);
      }
      if (width === 390 || width === 2048) {
        await cover.locator("[data-focus-trigger]").click();
        const popup = page.locator("[data-focus-popup]");
        await expect(popup).toBeVisible();
        await page.screenshot({ path: testInfo.outputPath(`focus-layout-menu-${width}.png`), animations: "disabled" });
        await popup.getByRole("button", { name: "Terminé" }).click();
        await expect(popup).toBeHidden();
      }
    }
    // La fiche jeu a sa propre largeur de bureau validée (100rem à
    // 1920 px), distincte de celle du catalogue. Les autres routes
    // gardent le plafond historique à 80rem.
    await page.setViewportSize({ width: 2048, height: 671 });
    await page.goto(`/library/${games[0].id}`);
    const detail = await page.locator("#contenu").boundingBox();
    expect(detail!.width).toBe(1600);
    await page.goto("/history");
    expect((await page.locator("#contenu").boundingBox())!.width).toBeLessThanOrEqual(1280);
  } finally {
    await db.game.deleteMany({ where: { id: { in: games.map(g => g.id) } } });
    await db.$disconnect();
  }
});
});

test("rayon mixte : six cartes alignées, guide intégré et quatre états distincts", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const owner = await db.user.findUniqueOrThrow({ where: { email: E2E_OWNER.email } });
  const fixtures = [
    { name: "Alpha : un titre volontairement long sur deux lignes", play: true, learn: true, guide: false },
    { name: "Beta", play: false, learn: true, guide: true },
    { name: "Charlie", play: true, learn: false, guide: false },
    { name: "Delta: une aventure épique", play: true, learn: true, guide: true },
    { name: "Echo", play: false, learn: true, guide: true },
    { name: "Foxtrot", play: true, learn: false, guide: false },
    { name: "Golf sans intention", play: false, learn: false, guide: false },
  ] as const;
  const guideContent = JSON.parse(readFileSync("e2e/fixtures/guide-v2.json", "utf8"));
  const games = await Promise.all(fixtures.map((f, index) => db.game.create({ data: {
    name: f.name, slug: randomUUID(), minPlayers: 1, maxPlayers: 5,
    durationMin: index % 2 ? 60 : null, durationMax: index % 2 ? 90 : null,
    complexity: index % 2 ? 3.8 : null, playedBefore: index % 2 === 0,
    ...(f.play || f.learn ? { focusPlans: { create: { ownerId: owner.id, play: f.play, learn: f.learn } } } : {}),
    ...(f.guide ? { rulesGuide: { create: { content: guideContent } } } : {}),
  } })));
  try {
    await loginAsOwner(page);
    for (const width of [390, 1440, 2048]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      const summary = page.getByRole("region", { name: "À explorer bientôt", exact: true });
      await expect(summary).toBeVisible();
      if (width >= 1440) await expect(summary.locator("[data-library-explore-game]")).toHaveCount(6);
      else await expect(summary.locator("[data-library-explore-game]")).toHaveCount(0);
      await page.getByRole("combobox", { name: "Étagère" }).selectOption("bientot");
      await expect(page).toHaveURL(/rayon=bientot/);
      const shelf = page.locator("[data-library-catalogue]");
      const cards = shelf.locator("[data-game-card]");
      await expect(cards).toHaveCount(6);
      const heights = await cards.evaluateAll(elements => elements.map(el => el.getBoundingClientRect().height));
      expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(2);
      const metadataTops = await cards.evaluateAll(elements => elements.map(el =>
        (el.querySelector("ul")?.getBoundingClientRect().top ?? 0) - el.getBoundingClientRect().top
      ));
      expect(Math.max(...metadataTops) - Math.min(...metadataTops)).toBeLessThan(2);
      expect(await cards.locator("[data-focus-trigger]").count()).toBe(6);
      expect(await cards.locator("a[data-cover-id] button").count()).toBe(0);
      // Une seule ligne de boîtes : aucun lien Griotte extérieur, il vit dans le menu.
      await expect(shelf.getByRole("link", { name: "Guide Griotte", exact: true })).toHaveCount(0);
      const states = await Promise.all(games.slice(0, 6).map((game, i) =>
        shelf.locator(`[data-game-card="${game.id}"] [data-focus-trigger]`).getAttribute("data-focus-state").then(state => ([
          state, fixtures[i].play && fixtures[i].learn ? "both" : fixtures[i].play ? "play" : "learn",
        ]))
      ));
      expect(states.every(([actual, expected]) => actual === expected)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`focus-layout-mixed-${width}.png`), animations: "disabled" });

      const guideMarker = shelf.locator(`[data-game-card="${games[1].id}"] [data-focus-trigger]`);
      await guideMarker.click();
      const popup = page.locator("[data-focus-popup]");
      await expect(popup.getByRole("link", { name: "Guide Griotte" })).toHaveAttribute("href", `/library/${games[1].id}/guide`);
      await popup.getByRole("button", { name: "Terminé" }).click();
      await expect(popup).toBeHidden();
      await shelf.locator(`[data-game-card="${games[0].id}"] [data-focus-trigger]`).click();
      await expect(popup.getByRole("link", { name: "Guide Griotte" })).toHaveCount(0);
      await popup.getByRole("button", { name: "Terminé" }).click();
      await expect(popup).toBeHidden();
    }
    await page.goto(`/?q=${encodeURIComponent(games[6].name)}`);
    const unselected = page.locator(`[data-game-card="${games[6].id}"]`);
    await expect(unselected.locator("[data-focus-trigger]")).toHaveAttribute("data-focus-state", "none");
    await unselected.locator("a[data-cover-id]").click();
    await expect(page).toHaveURL(new RegExp(`/library/${games[6].id}`));

    await page.goto("/?rayon=bientot");
    const shelf = page.locator("[data-library-catalogue]");
    await shelf.locator(`[data-game-card="${games[1].id}"] [data-focus-trigger]`).click();
    await page.locator("[data-focus-popup]").getByRole("link", { name: "Guide Griotte" }).click();
    await expect(page).toHaveURL(new RegExp(`/library/${games[1].id}/guide`));
  } finally {
    await db.game.deleteMany({ where: { id: { in: games.map(g => g.id) } } });
    await db.$disconnect();
  }
});
