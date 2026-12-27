import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { loginAsOwner, seededIds } from "./helpers";
import { E2E_NIGHT_SHARECODE, E2E_OWNER } from "./global-setup";

test.describe("fiche jeu : actions et types sans débordement", () => {
  for (const width of [320, 360, 390, 430, 1280, 1440, 2048]) {
    const mobile = width < 640;
    test.describe(`${width}px`, () => {
      test.use({ hasTouch: mobile, isMobile: mobile, deviceScaleFactor: 1 });
      test("les quatre intentions, le menu de gestion et les liens similaires restent accessibles", async ({ page }, testInfo) => {
        test.setTimeout(120_000);
        await page.setViewportSize({ width, height: width === 2048 ? 671 : 1000 });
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
            expect(rect!.x).toBeGreaterThanOrEqual(parent!.x - 1);
            expect(rect!.x + rect!.width).toBeLessThanOrEqual(parent!.x + parent!.width + 1);
            expect(rect!.y).toBeGreaterThanOrEqual(parent!.y - 1);
            expect(rect!.y + rect!.height).toBeLessThanOrEqual(parent!.y + parent!.height + 1);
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
            for (const target of [trigger, menu, similar, hero.getByRole("link", { name: "Ajouter les règles" }), hero.getByRole("link", { name: "Noter une partie" })]) {
              await contained(target);
            }
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
            expect(overflow).toBeLessThanOrEqual(1);
            const menuRect = await menu.boundingBox();
            const headingRect = await hero.getByRole("heading", { name, exact: true }).boundingBox();
            expect(menuRect!.x).toBeGreaterThan(headingRect!.x);
            expect(menuRect!.height).toBeGreaterThanOrEqual(44);
            const identityRect = await hero.locator("[data-detail-identity]").boundingBox();
            const prepRect = await hero.locator("[data-detail-preparation]").boundingBox();
            const focusRect = await trigger.boundingBox();
            expect(identityRect && prepRect && focusRect).toBeTruthy();
            if (mobile) {
              expect(prepRect!.y).toBeGreaterThanOrEqual(identityRect!.y + identityRect!.height);
              expect(focusRect!.y).toBeGreaterThanOrEqual(prepRect!.y + prepRect!.height);
            } else {
              expect(prepRect!.x).toBeGreaterThanOrEqual(identityRect!.x + identityRect!.width);
              expect(Math.abs(prepRect!.y - identityRect!.y)).toBeLessThan(2);
            }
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


test.describe("recette multi-écrans Rayons", () => {
test.use({ hasTouch: false, isMobile: false, deviceScaleFactor: 1 });
test("Rayons : titre long, extension, ticket réel et accès invité en lecture seule", async ({ page, browser }, testInfo) => {
  test.setTimeout(120_000);
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const owner = await db.user.findUniqueOrThrow({ where: { email: E2E_OWNER.email } });
  const { nightId } = await seededIds();
  const base = await db.game.create({ data: {
    name: "Les Chroniques du Royaume oublié : une immense aventure en plusieurs campagnes", slug: randomUUID(),
    minPlayers: 1, maxPlayers: 5, bggId: 987123456, bggRating: 8.33, durationMin: 60, durationMax: 90,
    setupMinutes: 10, explainMinutes: 20, storageLocation: "Rangement R11 privé",
    personalNote: { create: { userId: owner.id, rating: 7.5, comment: "Commentaire R11 privé" } },
    rulesGuide: { create: { content: JSON.parse(readFileSync("e2e/fixtures/guide-v2.json", "utf8")) } },
  } });
  const longName = "Les Chroniques du Royaume oublié : les batailles épiques au-delà des frontières du grand empire";
  const extension = await db.game.create({ data: {
    name: longName, slug: randomUUID(), minPlayers: 1, maxPlayers: 5, parentGameId: base.id,
  } });
  const nightGame = await db.nightGame.create({ data: { nightId, gameId: base.id } });
  const guest = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
  try {
    await loginAsOwner(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const [width, height] of [[320, 720], [390, 844], [2048, 671]]) {
      await page.setViewportSize({ width, height });
      const root = page.locator("[data-game-detail-hero]");
      const ticket = root.locator("[data-detail-preparation]");
      await page.goto(`/library/${extension.id}`);
      await expect(root.getByRole("heading", { name: longName, exact: true })).toBeVisible();
      await expect(ticket.getByRole("link", { name: "Ajouter les règles" })).toHaveAttribute("href", `/library/${extension.id}?onglet=regles#contenu-fiche`);
      await expect(ticket.getByRole("link", { name: "Trouver une règle" })).toHaveCount(0);
      await expect(ticket.getByText("Pas encore de guide, de livret ou de vidéo pour ce jeu.")).toBeVisible();
      await expect(root.getByRole("link", { name: `Extension de ${base.name}` })).toHaveAttribute("href", `/library/${base.id}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      await page.screenshot({ path: testInfo.outputPath(`rayons-extension-${width}.png`), animations: "disabled" });

      await root.getByRole("link", { name: `Extension de ${base.name}` }).click();
      await expect(ticket.getByRole("link", { name: "Apprendre", exact: true })).toHaveAttribute("href", `/library/${base.id}/guide`);
      await expect(ticket.getByRole("link", { name: "Trouver une règle" })).toHaveAttribute("href", `/library/${base.id}/guide/partie`);
      await expect(root.locator("[data-rating-summary]")).toHaveText("7,5/10");
      await expect(root.getByText("8,3 sur 10")).toBeVisible();
      await expect(ticket.getByRole("region", { name: "Temps à prévoir" })).toContainText("120 min au total (max.)");
      await expect(root.getByRole("link", { name: "Noter une partie" })).toHaveAttribute("href", `/parties/nouvelle?jeu=${base.id}`);
      await expect(root.getByRole("link", { name: "Toutes les règles" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      await page.screenshot({ path: testInfo.outputPath(`rayons-guide-${width}.png`), animations: "disabled" });
      for (const target of [
        ticket.getByRole("link", { name: "Apprendre", exact: true }),
        ticket.getByRole("link", { name: "Trouver une règle" }),
        ticket.getByRole("checkbox", { name: "Règles connues" }),
        root.getByRole("button", { name: "Modifier ma note", exact: true }),
        root.locator("[data-focus-trigger]"),
        root.getByRole("link", { name: "Noter une partie" }),
        root.getByLabel("Plus d'actions", { exact: true }),
      ]) {
        // Actionnabilité réelle : aucun autre élément (dock, titre,
        // voisin) ne doit intercepter le clic au centre du contrôle.
        await target.click({ trial: true });
      }
    }
    const root = page.locator("[data-game-detail-hero]");
    await root.getByRole("link", { name: "Toutes les règles" }).click();
    await expect(page).toHaveURL(/onglet=regles/);
    await expect(page.getByRole("navigation", { name: "Sections de la fiche" }).getByRole("link", { name: "Règles" })).toHaveAttribute("aria-current", "page");

    const menu = root.getByLabel("Plus d'actions", { exact: true });
    await menu.click();
    await expect(root.getByRole("link", { name: "Éditer" })).toBeVisible();
    await expect(root.getByRole("button", { name: "Prêter…" })).toBeVisible();
    await expect(root.getByRole("button", { name: /Je m.en suis séparé/ })).toBeVisible();
    await expect(root.getByRole("link", { name: "Voir sur BoardGameGeek" })).toHaveAttribute("href", "https://boardgamegeek.com/boardgame/987123456");
    await root.getByRole("button", { name: "Supprimer", exact: true }).click();
    const confirmation = page.getByRole("dialog");
    await expect(confirmation).toBeVisible();
    await confirmation.getByRole("button", { name: "Annuler" }).click();
    await expect(confirmation).toBeHidden();
    expect(await db.game.findUnique({ where: { id: base.id } })).not.toBeNull();

    // Vérification réelle à l'entrée invité : la note, le rangement,
    // les actions d'édition et les parties restent privés.
    const friend = await guest.newPage();
    await friend.goto(`/n/${E2E_NIGHT_SHARECODE}/jeux/${base.id}`);
    await expect(friend.getByRole("heading", { name: base.name, exact: true })).toBeVisible();
    await expect(friend.getByRole("link", { name: "Apprendre", exact: true })).toHaveAttribute("href", `/n/${E2E_NIGHT_SHARECODE}/jeux/${base.id}/guide`);
    for (const secret of ["Rangement R11 privé", "Commentaire R11 privé", "7,5/10"]) {
      await expect(friend.getByText(secret, { exact: true })).toHaveCount(0);
    }
    await expect(friend.getByRole("button", { name: "Modifier ma note" })).toHaveCount(0);
    await expect(friend.getByRole("link", { name: "Noter une partie" })).toHaveCount(0);
    await expect(friend.getByRole("navigation", { name: "Sections de la fiche" }).getByRole("link", { name: "Nos parties" })).toHaveCount(0);

    // Captures de recette d'une fiche courte en plus du cas limite ;
    // données de test seulement, aucune image ou source de production.
    await db.game.update({ where: { id: base.id }, data: {
      name: "Éclipse de recette", description: "Explore, améliore ta flotte et contrôle les secteurs de la galaxie.",
      designer: "Auteur fictif", publisher: "Éditeur fictif", minAge: 14, complexity: 3.9, bestPlayers: [4, 5],
    } });
    for (const [width, height, theme] of [[390, 844, "light"], [2048, 671, "light"], [390, 844, "dark"]] as const) {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await page.setViewportSize({ width, height });
      await page.goto(`/library/${base.id}`);
      const ticket = root.locator("[data-detail-preparation]");
      await expect(ticket.getByRole("link", { name: "Apprendre", exact: true })).toBeVisible();
      const bounds = await ticket.getByRole("link", { name: "Apprendre", exact: true }).boundingBox();
      expect(bounds).toBeTruthy();
      expect(bounds!.y + bounds!.height, "CTA au premier écran sur une fiche courte").toBeLessThan(height - (width < 640 ? 64 : 0));
      await page.screenshot({ path: testInfo.outputPath(`rayons-court-${theme}-${width}.png`), animations: "disabled" });
      if (width === 390) {
        const color = await ticket.evaluate(el => getComputedStyle(el).backgroundColor);
        expect(color).toBe(theme === "dark" ? "rgb(64, 49, 39)" : "rgb(239, 223, 187)");
        await root.screenshot({ path: testInfo.outputPath(`rayons-court-resume-${theme}-${width}.png`), animations: "disabled" });
      }
    }
  } finally {
    await guest.close();
    await db.nightGame.delete({ where: { id: nightGame.id } });
    await db.game.delete({ where: { id: extension.id } });
    await db.game.delete({ where: { id: base.id } });
    await db.$disconnect();
  }
});

});
