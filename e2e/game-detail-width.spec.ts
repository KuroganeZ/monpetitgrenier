import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { loginAsOwner } from "./helpers";
import { E2E_OWNER } from "./global-setup";

test.use({ hasTouch: false, isMobile: false, deviceScaleFactor: 1 });

test("fiche Rayons : largeur utile, préparation proportionnée et navigation PC", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const owner = await db.user.findUniqueOrThrow({ where: { email: E2E_OWNER.email } });
  const short = await db.game.create({ data: {
    name: "Archipel de recette", slug: randomUUID(), minPlayers: 2, maxPlayers: 4,
    durationMin: 60, durationMax: 90, setupMinutes: 10, explainMinutes: 20,
    designer: "Auteur fictif", publisher: "Éditeur fictif",
    description: "Explore un archipel fictif, prépare ta traversée et organise la partie.",
    personalNote: { create: { userId: owner.id, rating: 7.5 } },
    rulesGuide: { create: { content: JSON.parse(readFileSync("e2e/fixtures/guide-v2.json", "utf8")) } },
  } });
  const long = await db.game.create({ data: {
    name: "Les Chroniques du Royaume oublié : les batailles épiques au-delà des frontières du grand empire",
    slug: randomUUID(), minPlayers: 1, maxPlayers: 5, description: "Un jeu entièrement fictif.",
  } });
  const hero = page.locator("[data-game-detail-hero]");
  const ticket = hero.locator("[data-detail-preparation]");
  const shell = page.locator(".mpg-owner");
  try {
    await loginAsOwner(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const [width, height] of [[320, 720], [390, 844], [1440, 900], [2048, 671], [2048, 1026], [2560, 1252]]) {
      const desktop = width >= 1024;
      await page.setViewportSize({ width, height });
      for (const nav of desktop ? (["rail", "top"] as const) : (["rail"] as const)) {
        // La préférence persiste entre les fiches et les dimensions. Choisir
        // explicitement le mode évite de mesurer un « rail » en barre haute
        // après avoir testé la variante haute à l'itération précédente.
        await page.goto("/settings");
        const mode = page.getByRole("group", { name: "Navigation sur ordinateur" });
        const choice = mode.getByRole("button", { name: nav === "rail" ? "Rail" : "En haut", exact: true });
        await choice.click();
        await expect(choice).toHaveAttribute("aria-pressed", "true");
        await expect(shell).toHaveAttribute("data-desktop-nav", nav);
        for (const game of [short, long]) {
          await page.goto(`/library/${game.id}`);
          await expect(hero.getByRole("heading", { name: game.name, exact: true })).toBeVisible();
          await expect(shell).toHaveAttribute("data-desktop-nav", nav);
          const guideAction = ticket.getByRole("link", { name: game.id === short.id ? "Trouver une règle" : "Ajouter les règles", exact: true });
          await expect(guideAction).toBeVisible();
          await page.evaluate(() => scrollTo(0, 0));
          const main = await page.locator("#contenu").boundingBox();
          const identity = await hero.locator("[data-detail-identity]").boundingBox();
          const prep = await ticket.boundingBox();
          const timings = await ticket.locator("[data-detail-timings]").boundingBox();
          const action = await guideAction.boundingBox();
          const cover = await hero.locator('[class*="coverImage"]').boundingBox();
          const record = await hero.getByRole("link", { name: "Noter une partie" }).boundingBox();
          const ratingBox = await hero.locator("[data-detail-rating]").boundingBox();
          const selection = await hero.locator("[data-detail-selection]").boundingBox();
          expect(main && identity && prep && timings && action && cover && record && ratingBox && selection).toBeTruthy();
          expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
          if (desktop) {
            expect(main!.width).toBeGreaterThanOrEqual(width >= 1920 ? 1536 : nav === "rail" ? 1080 : 1280);
            expect(main!.width).toBeLessThanOrEqual(width >= 1920 ? 1601 : 1441);
            expect(identity!.width).toBeLessThanOrEqual(433);
            expect(cover!.height).toBeLessThanOrEqual(height <= 760 ? 221 : 301);
            expect(prep!.x).toBeGreaterThanOrEqual(identity!.x + identity!.width - 1);
            if (width >= 1920) {
              // Le ticket utilise la place supplémentaire pour juxtaposer les
              // temps ; les boutons ne s'étirent pas sur toute sa largeur.
              expect(timings!.x).toBeGreaterThan(action!.x + action!.width - 1);
              expect(action!.width).toBeLessThanOrEqual(660);
              expect(record!.x).toBeGreaterThanOrEqual(ratingBox!.x + ratingBox!.width - 1);
              expect(record!.y).toBeGreaterThanOrEqual(selection!.y + selection!.height - 1);
              expect(Math.abs(record!.width - selection!.width)).toBeLessThanOrEqual(1);
            } else {
              expect(record!.y).toBeGreaterThanOrEqual(ratingBox!.y + ratingBox!.height - 1);
              expect(Math.abs(record!.width - prep!.width)).toBeLessThanOrEqual(1);
            }
          } else {
            expect(prep!.y).toBeGreaterThanOrEqual(identity!.y + identity!.height - 1);
            expect(timings!.y).toBeGreaterThanOrEqual(action!.y + action!.height - 1);
            expect(record!.y).toBeGreaterThanOrEqual(ratingBox!.y + ratingBox!.height - 1);
          }
          for (const target of [guideAction, hero.getByRole("button", { name: "Modifier ma note" }), hero.locator("[data-focus-trigger]"), hero.getByLabel("Plus d'actions", { exact: true }), ticket.getByRole("checkbox", { name: "Règles connues" }), hero.getByRole("link", { name: "Noter une partie" })]) {
            await target.click({ trial: true });
          }
          if (game.id === short.id && desktop) {
            console.log("Largeur fiche", { width, height, nav, main: main!.width, identity: identity!.width, prep: prep!.width, timings: timings!.width, CTA: action!.width, record: record!.width, coverHeight: cover!.height, header: await page.locator(".mpg-owner > header").isVisible() });
            await page.evaluate(() => scrollTo(0, 0));
            await page.screenshot({ path: testInfo.outputPath(`detail-width-${width}x${height}-${nav}.png`), animations: "disabled" });
          }
        }
      }
    }
    await page.goto(`/library/${short.id}`);
    await page.setViewportSize({ width: 2048, height: 671 });
    const rating = hero.getByRole("button", { name: "Modifier ma note" });
    await rating.click();
    await expect(page.getByRole("button", { name: "Terminé", exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(rating).toBeFocused();
    expect((await db.personalGameNote.findUnique({ where: { gameId: short.id } }))?.rating).toBe(7.5);

    // L'élargissement ne doit toucher ni l'ajout d'une boîte ni le guide.
    await page.goto("/library/new");
    expect((await page.locator("#contenu").boundingBox())!.width).toBeLessThanOrEqual(1281);
    await page.goto(`/library/${short.id}/guide`);
    expect((await page.locator("#contenu").boundingBox())!.width).toBeLessThanOrEqual(1281);
  } finally {
    await db.game.deleteMany({ where: { id: { in: [short.id, long.id] } } });
    await db.$disconnect();
  }
});
