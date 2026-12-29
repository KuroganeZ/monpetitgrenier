import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { E2E_OWNER } from "./global-setup";
import { loginAsOwner } from "./helpers";

test("J5 : libellé visible Les 2 et définition des manches du Journal", async ({ page }) => {
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const owner = await db.user.findUniqueOrThrow({ where: { email: E2E_OWNER.email } });
  const name = "J5 accessibilité " + randomUUID();
  const game = await db.game.create({ data: {
    name, slug: randomUUID(), minPlayers: 2, maxPlayers: 4,
    focusPlans: { create: { ownerId: owner.id, play: true, learn: true } },
    personalNote: { create: { userId: owner.id, owned: true } },
  } });
  try {
    const play = await db.play.create({ data: { gameId: game.id, playedAt: new Date(), durationSeconds: 1800, playersCount: 4, roundCount: 3 } });
    await loginAsOwner(page);
    for (const theme of ["light", "dark"] as const) {
      await page.context().addCookies([{ name: "mpg_theme", value: theme, domain: "localhost", path: "/" }]);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/?q=" + encodeURIComponent(name));
      const marker = page.locator(`[data-game-card="${game.id}"] [data-focus-trigger]`);
      await expect(marker).toHaveAttribute("data-focus-state", "both");
      await expect(marker).toHaveAccessibleName(/Les 2 : Jouer et apprendre/);
      const coverAudit = await new AxeBuilder({ page }).include(`[data-game-card="${game.id}"]`).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
      expect(coverAudit.violations).toEqual([]);

      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto("/history?jeu=" + encodeURIComponent(game.id));
      const detail = page.locator(`[data-journal-detail="${play.id}"]`);
      await expect(detail).toBeVisible();
      await expect(detail.locator("dd").filter({ hasText: "3 manches" })).toBeVisible();
      const journalAudit = await new AxeBuilder({ page }).include(`[data-journal-detail="${play.id}"]`).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
      expect(journalAudit.violations).toEqual([]);
    }
  } finally {
    await db.play.deleteMany({ where: { gameId: game.id } });
    await db.game.delete({ where: { id: game.id } });
    await db.$disconnect();
  }
});
