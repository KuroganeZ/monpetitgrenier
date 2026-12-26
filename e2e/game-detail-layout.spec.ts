import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { loginAsOwner } from "./helpers";
import { E2E_OWNER } from "./global-setup";

test.describe("fiche jeu : actions et types sans débordement", () => {
  for (const width of [320, 360, 390, 430, 1280, 1440]) {
    const mobile = width < 640;
    test.describe(`${width}px`, () => {
      test.use({ hasTouch: mobile, isMobile: mobile, deviceScaleFactor: 1 });
      test("les quatre intentions, le menu de gestion et les liens similaires restent accessibles", async ({ page }, testInfo) => {
        test.setTimeout(120_000);
        await page.setViewportSize({ width, height: 1000 });
        const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
        const owner = await db.user.findUniqueOrThrow({ where: { email: E2E_OWNER.email } });
        const name = "Eternal de test : une très longue aventure coopérative";
        const tag = await db.gameType.create({ data: { name: `Coopératif ${randomUUID().slice(0, 6)}` } });
        const game = await db.game.create({ data: {
          name, slug: randomUUID(), minPlayers: 1, maxPlayers: 4, durationMin: 30, durationMax: 40,
          complexity: 2.8, minAge: 10, setupMinutes: 10, explainMinutes: 15,
          description: "Un jeu de gestion de cartes et de coopération dans un univers entièrement fictif.",
          designer: "Auteur de démonstration", publisher: "Éditeur fictif",
          types: { connect: { id: tag.id } },
          personalNote: { create: { userId: owner.id, rating: 7, comment: "Préserver" } },
        } });
        try {
          await loginAsOwner(page);
          const hero = page.locator("[data-game-detail-hero]");
          const trigger = hero.locator("[data-focus-trigger]");
          const menu = hero.locator('summary[aria-label="Plus d\'actions"]');
          const similar = hero.locator("summary").filter({ hasText: "Types et jeux similaires" });
          const click = async (target: typeof trigger) => mobile ? target.tap() : target.click();
          const contained = async (target: typeof trigger) => {
            const rect = await target.boundingBox();
            const parent = await hero.boundingBox();
            expect(rect && parent).toBeTruthy();
            expect(rect!.x).toBeGreaterThanOrEqual(parent!.x + 1);
            expect(rect!.x + rect!.width).toBeLessThanOrEqual(parent!.x + parent!.width - 1);
            expect(rect!.y).toBeGreaterThanOrEqual(parent!.y + 1);
            expect(rect!.y + rect!.height).toBeLessThanOrEqual(parent!.y + parent!.height - 1);
          };
          for (const state of ["none", "play", "learn", "both"] as const) {
            if (state !== "none") {
              await db.gameFocus.deleteMany({ where: { gameId: game.id } });
              await db.gameFocus.create({ data: { gameId: game.id, ownerId: owner.id, play: state !== "learn", learn: state !== "play" } });
            }
            await page.goto(`/library/${game.id}`);
            await page.waitForLoadState("networkidle");
            await expect(hero.getByRole("heading", { name, exact: true })).toBeVisible();
            await expect(trigger).toHaveAttribute("data-focus-state", state);
            for (const target of [trigger, menu, similar, hero.getByRole("link", { name: "Préparer la partie" }), hero.getByRole("link", { name: "Noter une partie" })]) {
              await contained(target);
            }
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
            expect(overflow).toBeLessThanOrEqual(1);
            const menuRect = await menu.boundingBox();
            const headingRect = await hero.getByRole("heading", { name, exact: true }).boundingBox();
            expect(menuRect!.x).toBeGreaterThan(headingRect!.x);
            expect(menuRect!.height).toBeGreaterThanOrEqual(44);
            if (mobile) {
              const focusRect = await trigger.boundingBox();
              const similarRect = await similar.boundingBox();
              expect(similarRect!.y).toBeGreaterThanOrEqual(focusRect!.y + focusRect!.height);
              expect(focusRect!.width).toBeGreaterThan(200);
            }
            await click(trigger);
            const popup = page.locator("[data-focus-popup]");
            await expect(popup).toBeVisible();
            await expect(popup.getByRole("button", { name: `Jouer bientôt : ${name}` })).toHaveAttribute("aria-pressed", String(state === "play" || state === "both"));
            await expect(popup.getByRole("button", { name: `Apprendre bientôt : ${name}` })).toHaveAttribute("aria-pressed", String(state === "learn" || state === "both"));
            if (state === "both" && width === 390) await page.screenshot({ path: testInfo.outputPath("detail-layout-focus-menu-390.png"), animations: "disabled" });
            await click(popup.getByRole("button", { name: "Terminé" }));
            await expect(popup).toBeHidden();
            await click(menu);
            await expect(hero.getByRole("link", { name: "Éditer" })).toBeVisible();
            if (state === "both" && width === 390) await page.screenshot({ path: testInfo.outputPath("detail-layout-actions-menu-390.png"), animations: "disabled" });
            if (mobile) await menu.tap();
            else { await menu.focus(); await page.keyboard.press("Escape"); }
            await expect(hero.getByRole("link", { name: "Éditer" })).toBeHidden();
            await click(similar);
            await expect(hero.getByRole("link", { name: tag.name })).toBeVisible();
            await expect(hero.getByRole("link", { name: "Autres jeux à 4" })).toHaveAttribute("href", "/?players=4");
            await expect(hero.getByRole("link", { name: "Autres en 45 min max" })).toHaveAttribute("href", "/?maxDuration=45");
            if (state === "both") await page.screenshot({ path: testInfo.outputPath(`detail-layout-types-${width}.png`), animations: "disabled" });
            await click(similar);
            if (state === "both" || (state === "learn" && width === 390)) await page.screenshot({ path: testInfo.outputPath(`detail-layout-${state === "learn" ? "learn-" : ""}${width}.png`), animations: "disabled" });
          }
          await expect(trigger).toHaveAttribute("data-focus-state", "both");
          expect(await db.personalGameNote.findUnique({ where: { gameId: game.id } })).toMatchObject({ rating: 7, comment: "Préserver" });
        } finally {
          await db.game.delete({ where: { id: game.id } });
          await db.gameType.delete({ where: { id: tag.id } });
          await db.$disconnect();
        }
      });
    });
  }
});
