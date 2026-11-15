// Bilan de soirée : une soirée d'hier, jamais bilantée, est rappelée sur
// l'accueil ; l'organisateur coche le jeu joué et touche le gagnant, en un
// écran ; la partie part au journal.

import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { loginAsOwner } from "./helpers";

test("bilan d'une soirée en un écran, depuis le rappel de l'accueil", async ({ page }) => {
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const run = Date.now().toString(36).slice(-5);
  const title = `Soirée bilan ${run}`;
  const winner = `Léa${run}`;
  const owner = await db.user.findFirstOrThrow();
  const game = await db.game.findUniqueOrThrow({ where: { slug: "e2e-catan" } });
  const night = await db.night.create({
    data: {
      ownerId: owner.id,
      shareCode: `bilan${run}`,
      title,
      // La plus récente des soirées à bilanter : c'est elle que l'accueil rappelle.
      date: new Date(Date.now() - 20 * 60 * 60 * 1000),
      nightGames: { create: { gameId: game.id } },
      participants: {
        create: [
          { name: winner, cookieId: `c1-${run}`, rsvp: "YES" },
          { name: `Max${run}`, cookieId: `c2-${run}`, rsvp: "YES" },
        ],
      },
    },
  });

  try {
    await loginAsOwner(page);
    await page.goto("/");
    await page.getByRole("link", { name: new RegExp(`${title}.*attend son bilan`) }).click();
    // Délais longs : en dev, la première visite d'une page la compile, ce
    // qui dépasse parfois les 5 s par défaut quand toute la suite tourne.
    await expect(page.getByRole("heading", { name: "Bilan de la soirée" })).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole("button", { name: "E2E Catan joué" }).click();
    await page.getByRole("button", { name: winner, exact: true }).click();
    await page.getByRole("button", { name: /Enregistrer le bilan · 1 jeu/ }).click();

    await page.waitForURL(new RegExp(`/nights/${night.id}$`), { timeout: 15_000 });
    await expect(page.getByText("Revoir le bilan")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Comment s'est passée la soirée ?")).toHaveCount(0);

    const ng = await db.nightGame.findFirstOrThrow({
      where: { nightId: night.id },
      select: { wasPlayed: true, winnerParticipant: { select: { name: true } } },
    });
    expect(ng.wasPlayed).toBe(true);
    expect(ng.winnerParticipant?.name).toBe(winner);
    expect(await db.play.count({ where: { nightId: night.id } })).toBe(1);
    // Les deux invités qui ont dit oui ont joué : le journal les compte,
    // rattachés au carnet d'amis, avec la victoire du gagnant.
    const scores = await db.playScore.findMany({
      where: { play: { nightId: night.id } },
      select: { won: true, player: { select: { name: true } } },
    });
    expect(scores.map((x) => [x.player.name, x.won]).sort()).toEqual(
      [
        [`Max${run}`, false],
        [winner, true],
      ].sort(),
    );
    expect((await db.night.findUniqueOrThrow({ where: { id: night.id } })).recapClosedAt).not.toBeNull();
  } finally {
    await db.play.deleteMany({ where: { nightId: night.id } });
    await db.player.deleteMany({ where: { name: { in: [winner, `Max${run}`] } } });
    await db.night.delete({ where: { id: night.id } });
    await db.$disconnect();
  }
});
