import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { loginAsOwner } from "./helpers";

test("Griotte : icône compacte, état statique, plate sombre et repli hors ligne", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/login");
  const welcome = page.locator('img[data-mascot-state="accueillir"]');
  await expect(welcome).toHaveAttribute("src", "/mascotte/club57/accueillir.webp");
  await expect(welcome).toHaveCSS("background-image", /rgb\(244, 234, 214\)/);
  await expect(welcome).toHaveCSS("border-top-left-radius", "0px");
  await expect(welcome).toHaveCSS("animation-name", "none");
  await welcome.click();
  await expect(welcome).toHaveAttribute("src", "/mascotte/club57/accueillir.webp");
  await loginAsOwner(page);
  await page.goto("/");
  const icon = page.locator('img[data-mascot-sprite="icone"]:visible').first();
  await expect(icon).toBeVisible();
  expect((await icon.boundingBox())!.width).toBeLessThanOrEqual(44);
  await expect(icon).toHaveAttribute("alt", "");
  await expect(icon).toHaveAttribute("aria-hidden", "true");
  await expect(icon).toHaveCSS("animation-name", "none");
  await page.goto("/hors-ligne");
  const calm = page.locator('img[data-mascot-state="rassurer"]');
  await expect(calm).toHaveAttribute("src", "/mascotte/club57/rassurer.webp");
  await expect.poll(() => calm.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(calm).toHaveCSS("animation-name", "none");
  await expect(page.getByRole("heading", { name: "Pas de réseau" })).toBeVisible();
});

test("Griotte : flux du bot sans fausse certitude, erreur et mouvement réduit", async ({ page }) => {
  // La route du bot est simulée au niveau navigateur ; aucun appel fournisseur.
  test.skip(process.env.MPG_GRIOTTE_BOT_RECIPE !== "1", "Activer seulement sur la recette isolée avec clé factice.");
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const guide = JSON.parse(readFileSync("e2e/fixtures/guide-v2.json", "utf8"));
  const game = await db.game.create({ data: {
    name: "Griotte recette fictive", slug: randomUUID(), minPlayers: 2, maxPlayers: 4, rulesGuide: { create: { content: guide } },
  } });
  try {
    const book = await db.gameRulebook.create({ data: {
      gameId: game.id, title: "Livret fictif", fileName: "factice.pdf", storedName: randomUUID() + ".pdf", sizeBytes: 12,
    } });
    await loginAsOwner(page);
    await page.setViewportSize({ width: 320, height: 720 });
    await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "dark" });
    const path = `/library/${game.id}`;
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    let requests = 0;
    await page.route(`**${path}/bot`, async route => {
      if (route.request().method() !== "POST") { await route.fallback(); return; }
      requests += 1;
      if (requests === 1) {
        await pending;
        // L'apparence d'une citation dans le texte ne suffit pas à certifier.
        await route.fulfill({ contentType: "text/plain", body: "On pioche 2 cartes (livret, p. 12)." });
      } else {
        await route.fulfill({ contentType: "application/json", status: 503, body: JSON.stringify({ error: "Recette : source indisponible." }) });
      }
    });
    try {
      await page.goto(path + "?onglet=regles");
      const bot = page.locator('section[aria-labelledby="bot-regles"]');
      const welcome = bot.locator('img[data-mascot-state="accueillir"]');
      await expect(welcome).toBeVisible();
      await welcome.click();
      await expect(welcome).toHaveAttribute("src", "/mascotte/club57/accueillir.webp");
      const question = bot.getByRole("textbox", { name: /Ta question/ });
      await question.fill("Combien de cartes ?");
      await bot.getByRole("button", { name: "Envoyer la question" }).click();
      const searching = bot.locator('img[data-mascot-state="chercher"]');
      await expect(searching).toBeVisible();
      await expect(searching).toHaveCSS("animation-iteration-count", "1");
      release();
      const checking = bot.locator('img[data-mascot-state="verifier"]');
      await expect(checking).toBeVisible();
      await expect(bot.getByText("Réponse à confronter aux sources")).toBeVisible();
      await expect(bot.getByText("On pioche 2 cartes (livret, p. 12).")).toBeVisible();
      await expect(bot.getByRole("link", { name: "p. 12", exact: true })).toHaveAttribute("href", `/livrets/${book.id}#page=12`);
      await expect(bot.locator('img[data-mascot-state="expliquer"]')).toHaveCount(0);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await expect(checking).toHaveCSS("animation-name", "none");
      await question.fill("Et le tour ?");
      await bot.getByRole("button", { name: "Envoyer la question" }).click();
      const calm = bot.locator('img[data-mascot-state="rassurer"]');
      await expect(calm).toBeVisible();
      await expect(calm).toHaveCSS("animation-name", "none");
      await expect(bot.getByRole("alert")).toContainText("Recette : source indisponible.");
      await expect(question).toHaveValue("Et le tour ?");
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      expect(requests).toBe(2);
    } finally { release(); }
  } finally { await db.game.delete({ where: { id: game.id } }); await db.$disconnect(); }
});
