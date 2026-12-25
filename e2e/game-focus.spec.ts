import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { loginAsOwner } from "./helpers";
import { E2E_OWNER } from "./global-setup";

for (const width of [360, 1280]) {
  test(`À explorer bientôt : intentions, filtres, retrait et données intactes (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
    const owner = await db.user.findUniqueOrThrow({ where: { email: E2E_OWNER.email } });
    const name = `Focus ${randomUUID().slice(0, 8)}`;
    const game = await db.game.create({ data: {
      name, slug: randomUUID(), minPlayers: 1, maxPlayers: 4, playedBefore: true,
      personalNote: { create: { userId: owner.id, rating: 7, comment: "Préserver" } },
    } });
    try {
      await loginAsOwner(page);
      await page.goto(`/library/${game.id}`);
      await page.waitForLoadState("networkidle");
      const play = page.getByRole("button", { name: `Jouer bientôt : ${name}` });
      const learn = page.getByRole("button", { name: `Apprendre bientôt : ${name}` });
      await expect(play).toHaveAttribute("aria-pressed", "false");
      await play.click();
      await expect(play).toHaveAttribute("aria-pressed", "true");
      await expect(learn).toHaveAttribute("aria-pressed", "false");
      await learn.click();
      await expect(learn).toHaveAttribute("aria-pressed", "true");
      await page.reload();
      await expect(play).toHaveAttribute("aria-pressed", "true");
      await expect(learn).toHaveAttribute("aria-pressed", "true");

      await page.goto("/");
      await expect(page.getByRole("region", { name: "À ressortir", exact: true })).toHaveCount(0);
      await expect(page.getByRole("link", { name: /Suggestions : .* jeux à ressortir/ })).toBeVisible();
      const shelves = page.getByRole("navigation", { name: "Rayons de la ludothèque" });
      await shelves.getByRole("link", { name: /À explorer bientôt/ }).click();
      await expect(page).toHaveURL(/rayon=bientot/);
      const intents = page.getByRole("navigation", { name: "Intentions à explorer" });
      await intents.getByRole("link", { name: /^Jouer/ }).click();
      await expect(page).toHaveURL(/rayon=bientot-jouer/);
      const covers = page.locator(`[data-selection-root] [data-cover-id="${game.id}"]`);
      await expect(covers).toBeVisible();
      await play.click();
      await expect(covers).toHaveCount(0);
      await intents.getByRole("link", { name: /^Apprendre/ }).click();
      await expect(page).toHaveURL(/rayon=bientot-apprendre/);
      await expect(covers).toBeVisible();
      const { scroll, client } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(scroll).toBeLessThanOrEqual(client);
      await learn.click();
      await expect(covers).toHaveCount(0);

      await page.goto(`/?q=${encodeURIComponent(name)}`);
      await expect(covers).toBeVisible();
      await expect(play).toHaveAttribute("aria-pressed", "false");
      await expect(learn).toHaveAttribute("aria-pressed", "false");
      expect(await db.personalGameNote.findUnique({ where: { gameId: game.id } })).toMatchObject({ rating: 7, comment: "Préserver" });
      expect(await db.game.findUnique({ where: { id: game.id } })).toMatchObject({ playedBefore: true });
    } finally {
      await db.game.delete({ where: { id: game.id } });
      await db.$disconnect();
    }
  });
}
