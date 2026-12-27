import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { loginAsOwner, seededIds } from "./helpers";
import { E2E_NIGHT_SHARECODE } from "./global-setup";

function facts(page: Page) {
  return page.getByRole("region", { name: "En bref", exact: true });
}

function value(page: Page, label: string) {
  return facts(page).locator("dt").filter({ hasText: new RegExp(`^${label}$`) }).locator("..").locator("dd");
}

test("les temps et la note BGG sont immédiatement lisibles dans la fiche", async ({ page, browser }, testInfo) => {
  test.setTimeout(120_000);
  const { gameId } = await seededIds();
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const original = await db.game.findUniqueOrThrow({ where: { id: gameId }, select: {
    durationMin: true, durationMax: true, setupMinutes: true, explainMinutes: true,
    bggId: true, bggRating: true, minAge: true, complexity: true, storageLocation: true,
  } });
  const guest = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
  try {
    await db.game.update({ where: { id: gameId }, data: {
      durationMin: 60, durationMax: 120, setupMinutes: null, explainMinutes: null,
      bggId: 987654321, bggRating: 8, minAge: 14, complexity: 3.4, storageLocation: "Rangement privé E2E",
    } });
    await loginAsOwner(page);
    await page.goto(`/library/${gameId}`);
    await expect(value(page, "Installation")).toHaveText("À renseigner");
    await expect(value(page, "Explication")).toHaveText("À renseigner");
    await expect(value(page, "Note BGG")).toContainText("8,0 sur 10");
    await expect(facts(page).getByRole("link", { name: /Voir la fiche BGG/ })).toHaveAttribute("href", "https://boardgamegeek.com/boardgame/987654321");
    // Les faits ne sont pas cachés sous une disclosure (le menu de
    // gestion et les liens similaires sont distincts et restent libres).
    for (const label of ["Installation", "Explication", "Note BGG"]) {
      await expect(value(page, label)).toBeVisible();
      expect(await value(page, label).evaluate(el => !!el.closest("details"))).toBe(false);
    }
    const timing = facts(page).getByRole("region", { name: "Temps à prévoir" });
    await expect(timing).toContainText("Durée à vérifier");
    await expect(timing).toContainText("installation, explication");
    await expect(facts(page).getByText("Rangement privé E2E")).toBeVisible();

    await db.game.update({ where: { id: gameId }, data: { setupMinutes: 15, explainMinutes: 20 } });
    await page.reload();
    await expect(value(page, "Installation")).toHaveText("15 min");
    await expect(value(page, "Explication")).toHaveText("20 min");
    await expect(timing).toContainText("155 min au total (max.)");
    await timing.getByRole("checkbox", { name: "Règles connues" }).check();
    await expect(timing).toContainText("135 min au total (max.)");
    await expect(value(page, "Explication")).toHaveText("20 min");
    await timing.getByRole("checkbox", { name: "Règles connues" }).uncheck();
    await expect(timing).toContainText("155 min au total (max.)");

    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(value(page, "Note BGG")).toBeVisible();
      const bounds = await facts(page).evaluate(el => ({ scroll: el.scrollWidth, client: el.clientWidth }));
      expect(bounds.scroll).toBeLessThanOrEqual(bounds.client + 1);
      await facts(page).screenshot({ path: testInfo.outputPath(`facts-${width}.png`), animations: "disabled" });
    }

    const friend = await guest.newPage();
    await friend.goto(`/n/${E2E_NIGHT_SHARECODE}/jeux/${gameId}`);
    await expect(value(friend, "Installation")).toHaveText("15 min");
    await expect(value(friend, "Explication")).toHaveText("20 min");
    await expect(value(friend, "Note BGG")).toContainText("8,0 sur 10");
    await expect(facts(friend).getByText("Rangement privé E2E")).toHaveCount(0);

    await db.game.update({ where: { id: gameId }, data: { explainMinutes: null, bggId: null, bggRating: null } });
    await page.reload();
    await expect(value(page, "Note BGG")).toHaveText("Non renseignée");
    await expect(timing).toContainText("Durée à vérifier");
    await timing.getByRole("checkbox", { name: "Règles connues" }).check();
    await expect(timing).toContainText("135 min au total (max.)");
  } finally {
    await guest.close();
    await db.game.update({ where: { id: gameId }, data: original });
    await db.$disconnect();
  }
});
