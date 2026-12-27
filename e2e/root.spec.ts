import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { E2E_NIGHT_SHARECODE } from "./global-setup";
import { loginAsOwner, seededIds, chooseGuideFile } from "./helpers";

test.use({ contextOptions: { reducedMotion: "reduce" } });

for (const width of [320, 390, 1440, 2048]) test("Root · de la première décision à une réponse justifiée · " + width, async ({ page, browser }, testInfo) => {
  test.setTimeout(180_000);
  const { nightId } = await seededIds();
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const game = await db.game.create({ data: {
    name: "Root", slug: "root-test-" + Date.now(), minPlayers: 2, maxPlayers: 6,
  } });
  try {
    await db.nightGame.create({ data: { nightId, gameId: game.id } });
    await loginAsOwner(page);
    const base = "/library/" + game.id + "/guide";
    await page.goto(base + "/importer");
    await chooseGuideFile(page, "root-guide-donnees - Claude-v2.json", "Root");
    await page.getByRole("button", { name: /Enregistrer le guide/ }).click();
    await page.waitForURL("**" + base);
    const visitor = await browser.newContext({ deviceScaleFactor: 1, reducedMotion: "reduce", viewport: { width, height: width === 320 ? 640 : width === 390 ? 844 : width === 2048 ? 671 : 960 }, isMobile: width < 500, hasTouch: width < 500 });
    const guest = await visitor.newPage();
    const path = "/n/" + E2E_NIGHT_SHARECODE + "/jeux/" + game.id + "/guide";
    const capture = async (name: string) => {
      await guest.evaluate(() => document.fonts.ready);
      await guest.evaluate(() => window.scrollTo(0, 0));
      expect.soft(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await guest.screenshot({path:testInfo.outputPath(`${name}-${width}.png`), animations:"disabled"});
      if (process.env.ROOT_SHOTS) {
        const prefix = process.env.ROOT_SHOTS + "/" + name + "-" + width;
        await guest.screenshot({ path: prefix + ".png", animations: "disabled", style: "nextjs-portal {display:none}" });
        const style = await guest.addStyleTag({ path: "e2e/fixtures/index-terrain.css" });
        await guest.screenshot({ path: prefix + "-index.png", animations: "disabled", style: "nextjs-portal {display:none}" });
        await style.evaluate(el => el.parentNode?.removeChild(el));
      }
      const audit = await new AxeBuilder({ page: guest }).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
      expect.soft(audit.violations.map(v => [v.id,v.nodes.slice(0,3).map(n => [n.target,n.failureSummary])]), name).toEqual([]);
    };
    await guest.goto(path);
    await expect(guest.getByRole("searchbox")).toBeVisible();
    await expect(guest.getByText("La course aux 30 points")).toBeVisible();
    await expect(guest.getByText("Remplacer le guide")).toHaveCount(0);
    await capture("entree");
    // Root n'impose plus le clair : le même guide suit Auto à chaud.
    if (width === 390) {
      const carnet = guest.locator("[data-guide-host]").first();
      await guest.emulateMedia({ colorScheme: "dark" });
      await expect(carnet).toHaveCSS("color-scheme", "dark");
      const nightColor = await carnet.evaluate(el => getComputedStyle(el).backgroundColor);
      await capture("entree-nuit");
      await guest.emulateMedia({ colorScheme: "light" });
      await expect(carnet).toHaveCSS("color-scheme", "light");
      expect(await carnet.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(nightColor);
    }
    const choice = guest.getByRole("button", { name: "Construire", exact: true });
    if (width === 390) await choice.tap();
    else await choice.press("Enter");
    await expect(guest.getByText(/Oui ! En construisant/)).toBeVisible();
    await guest.getByRole("link", { name: "En partie", exact: true }).first().click();
    await expect(guest.getByText("Un doute à table")).toBeVisible();
    await capture("partie");
    const q = "Est-ce que la Canopée peut construire un perchoir dans la clairière du Donjon ?";
    const start = Date.now();
    const search = guest.getByRole("searchbox");
    const quick = guest.getByRole("region", { name: "Accès rapides", exact: true });
    await expect(quick).toBeVisible();
    await search.scrollIntoViewIfNeeded();
    const before = await search.boundingBox();
    const panelBefore = await quick.boundingBox();
    await search.fill(q);
    expect(await search.boundingBox()).toEqual(before);
    expect(await quick.boundingBox()).toEqual(panelBefore);
    await search.press("Escape");
    await expect(search).toHaveValue(q);
    await expect(search).toBeFocused();
    await search.press("Enter");
    await expect(guest.getByText(/Non, tant que/)).toBeVisible();
    const shortAnswer = guest.getByRole("complementary", { name: "Réponse courte" });
    await expect(shortAnswer).toContainText("p. 4, 5");
    const explained = shortAnswer.locator('img[data-mascot-state="expliquer"]');
    await expect(explained).toHaveAttribute("src", "/mascotte/club57/expliquer.webp");
    await expect(explained).toHaveAttribute("alt", "");
    expect(await explained.evaluate(el => el.getBoundingClientRect().width)).toBe(64);
    console.log("Recherche automatisée (ms)", Date.now() - start);
    await capture("reponse");
    await guest.getByRole("link", { name: "§ 6.2.2" }).click();
    await expect(guest.getByRole("link", { name: /^Suivant :/ })).toBeVisible();
    const source = guest.locator("article details > summary").filter({hasText: /§ 6.2.2/}).first();
    await expect(source).toBeVisible();
    const box = await source.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    await source.press("Enter");
    await expect(guest.getByText(/^Édition : La Loi de Root/)).toBeVisible();
    await source.press("Space");
    await expect(source).toBeFocused();
    await capture("fiche");
    await guest.getByRole("link", { name: /^Suivant :/ }).click();
    await expect(guest).toHaveURL(/canopee-decret-et-crise.*depuis=partie/);
    await guest.getByRole("link", { name: "Retour aux résultats" }).click();
    await expect(guest.getByRole("searchbox")).toHaveValue(q);
    await expect(guest.getByText(/Non, tant que/)).toBeVisible();
    // Même jeu, cette fois par le lien choisi par l’hôte, sans soirée.
    const code = game.id.slice(-8);
    await db.rulesGuide.update({ where: { gameId: game.id }, data: {
      guestShareCode: code, guestEtapes: ["c1","c2","c4"],
    } });
    const direct = "/g/" + code;
    await guest.goto(direct);
    await expect(guest.locator('a[href$="/etape/c3"]')).toHaveCount(0);
    await expect(guest.getByRole("link", { name: "Trouver une règle" })).toBeVisible();
    await capture("invite");
    await guest.getByRole("link", { name: /Apprendre avec Griotte/ }).click();
    await guest.getByRole("button", { name: "C'est parti !" }).waitFor();
    await capture("griotte");
    await guest.getByRole("button", { name: "C'est parti !" }).click();
    await guest.getByRole("button", { name: "J'ai compris" }).first().click();
    await capture("lecture");
    await guest.getByRole("button", { name: "J'ai compris" }).first().press("Enter");
    await capture("attention");
    await guest.getByRole("button", { name: /Noté/ }).press("Enter");
    await expect.poll(() => guest.evaluate(() => JSON.stringify(localStorage))).toContain("mpg-chemin");
    await guest.goto(direct);
    await guest.getByRole("link", { name: /Reprendre avec Griotte/ }).waitFor();
    await guest.getByRole("link", { name: "Trouver une règle" }).click();
    await guest.getByRole("button", { name: /Ma partie/ }).first().click();
    const sheet = guest.getByRole("dialog", { name: "Ta partie" });
    await sheet.waitFor();
    await capture("filtre");
    await sheet.getByRole("checkbox").first().check();
    await sheet.getByRole("button", { name: "Voir mes règles" }).click();
    await expect.poll(async () => (await visitor.cookies()).some(c => c.name === "mpg-ma-partie")).toBe(true);
    await guest.reload();
    await expect(guest.getByRole("button", { name: /Ma partie/ }).first()).toContainText(/module|Rivière|extension/i);
    await guest.getByRole("searchbox").fill("Puis-je garder plus de cinq cartes en main ?");
    await guest.getByRole("searchbox").press("Enter");
    await expect(guest.getByText("Les passages trouvés ne suffisent pas pour trancher.")).toBeVisible();
    await expect(guest.getByRole("complementary", { name: "Passages du guide" }).locator('img[data-mascot-state="verifier"]')).toHaveAttribute("src", "/mascotte/club57/verifier.webp");
    await guest.getByRole("searchbox").fill("gagnier partie");
    await guest.getByRole("searchbox").press("Enter");
    await expect(guest.getByRole("complementary", { name: "Passages du guide" })).toContainText("30 points");
    await db.rulesGuide.update({ where: { gameId: game.id }, data: { guestShareCode: null } });
    await guest.goto(direct);
    await expect(guest.getByText(/Ce guide n.est pas disponible/)).toBeVisible();
    await visitor.close();
  } finally {
    await db.nightGame.deleteMany({ where: { gameId: game.id } });
    await db.game.delete({ where: { id: game.id } });
    await db.$disconnect();
  }
});
