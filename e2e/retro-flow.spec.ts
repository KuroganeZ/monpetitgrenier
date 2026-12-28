// Rétrospective de l'année : la page s'ouvre sur ses cartes, et chaque
// carte existe en image PNG au format story, réservée au propriétaire.
//
// Le test crée un jeu de l'année déterministe, puis retire ses parties :
// il ne dépend pas des égalités laissées dans le journal par les autres parcours.

import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { loginAsOwner, seededIds } from "./helpers";

test("ouvrir la rétro de l'année et récupérer une carte en image", async ({
  page,
  request,
}) => {
  const year = new Date().getFullYear();
  const { gameId } = await seededIds();
  const db = new PrismaClient({
    datasources: { db: { url: process.env.E2E_DATABASE_URL } },
  });
  // Créer un vrai concurrent, devant toutes les parties déjà présentes,
  // puis garantir Catan premier d'une partie. L'ancien fixture d'une
  // partie rendait le résultat dépendant des égalités du journal.
  const { rival, fixture } = await db.$transaction(async tx => {
    const counts = await tx.play.groupBy({ by: ["gameId"], _count: { _all: true } });
    const target = Math.max(0, ...counts.map(c => c._count._all)) + 1;
    const rival = await tx.game.create({ data: {
      name: "AAA Rétro concurrent " + randomUUID().slice(0, 7), slug: randomUUID(), minPlayers: 1, maxPlayers: 4,
    } });
    const fixture = await tx.play.createManyAndReturn({
      data: [
        ...Array.from({ length: target }, () => ({ gameId: rival.id, playedAt: new Date() })),
        ...Array.from({ length: target + 1 }, () => ({ gameId, playedAt: new Date() })),
      ],
      select: { id: true },
    });
    return { rival, fixture };
  });

  try {
    // Sans session, l'image est refusée.
    const anonymous = await request.get(`/retro/${year}/carte/jeux`);
    expect(anonymous.status()).toBe(401);

    await loginAsOwner(page);
    await page.goto("/history");
    await page.locator("main").getByRole("link", { name: "Rétrospective de l'année" }).click();
    await page.waitForURL(/\/retro\/\d{4}$/);

    await page.goto(`/retro/${year}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Rétro ${year}`);
    // Mode histoire : une carte à la fois ; on avance jusqu'au jeu de l'année.
    const card = page.getByRole("article", { name: /^Le jeu de l'année/ });
    for (let i = 0; i < 6 && !(await card.isVisible()); i++) {
      await page.getByRole("button", { name: "Carte suivante" }).click();
    }
    await expect(card.getByRole("heading", { name: "E2E Catan" })).toBeVisible();
    await expect(card.getByRole("listitem").filter({ hasText: rival.name })).toBeVisible();

    const res = await page.request.get(`/retro/${year}/carte/jeux`);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/png");
    const png = await res.body();
    // Signature PNG, puis largeur et hauteur de l'en-tête IHDR.
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(1080);
    expect(png.readUInt32BE(20)).toBe(1920);

    // Une carte inconnue n'existe pas.
    expect((await page.request.get(`/retro/${year}/carte/inconnue`)).status()).toBe(404);
  } finally {
    await db.play.deleteMany({ where: { id: { in: fixture.map(p => p.id) } } });
    await db.game.delete({ where: { id: rival.id } });
    await db.$disconnect();
  }
});


test("le jeton de la rétro et ses décorations ne recouvrent aucun titre", async ({ page }) => {
  const year = new Date().getFullYear();
  const { gameId } = await seededIds();
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  // Un champion du mois AVEC une série : la carte doit garder ces ornements
  // (la couronne et le badge étaient précisément ceux qui débordaient).
  const player = await db.player.create({ data: { name: "Rétro E2E", nameKey: "retro e2e" } });
  const plays: string[] = [];
  try {
    const winsByPlayer = await db.playScore.groupBy({
      by: ["playerId"],
      where: { won: true },
      _count: { _all: true },
    });
    const wins = Math.max(3, ...winsByPlayer.map((entry) => entry._count._all + 1));
    for (let i = 0; i < wins; i++) {
      const play = await db.play.create({
        data: {
          gameId,
          playedAt: new Date(),
          scores: { create: { playerId: player.id, won: true } },
        },
      });
      plays.push(play.id);
    }

    await page.emulateMedia({ reducedMotion: "reduce" });
    await loginAsOwner(page);
    for (const [width, height] of [[320, 700], [390, 844], [569, 871], [1440, 1000]]) {
      await page.setViewportSize({ width, height });
      await page.goto(`/retro/${year}`);
      const card = page.getByRole("article", { name: /^Le plus de victoires/ });
      for (let i = 0; i < 6 && !(await card.isVisible()); i++) {
        await page.getByRole("button", { name: "Carte suivante" }).click();
      }
      await expect(card).toBeVisible();
      const face = card.locator('[data-retro="faces"] > span').first();
      const kicker = card.locator('[data-retro="kicker"]');
      const title = card.locator('[data-retro="title"]');
      const crown = face.locator("svg");
      const badge = face.getByText(`×${wins}`, { exact: true });
      const initial = face.locator(":scope > span").nth(1);
      await expect(crown).toBeVisible();
      await expect(badge).toBeVisible();
      await expect(initial).toBeVisible();

      // Les boîtes doivent rester dans leur propre rangée, entre les deux
      // titres, et à l'intérieur de la carte. Vérifie aussi que le disque
      // suit bien les proportions de la carte, au lieu de rester à 256px.
      const bounds = (await card.boundingBox())!;
      const disk = (await face.boundingBox())!;
      const top = (await kicker.boundingBox())!;
      const bottom = (await title.boundingBox())!;
      expect(disk.width / bounds.width, `avatar à ${width}px`).toBeCloseTo(0.28, 2);
      for (const part of [face, crown, badge, initial]) {
        const box = (await part.boundingBox())!;
        expect(box.y, `ornement sous le surtitre à ${width}px`).toBeGreaterThan(top.y + top.height);
        expect(box.y + box.height, `ornement au-dessus du titre à ${width}px`).toBeLessThan(bottom.y);
        expect(box.x, `ornement à gauche à ${width}px`).toBeGreaterThan(bounds.x);
        expect(box.x + box.width, `ornement à droite à ${width}px`).toBeLessThan(bounds.x + bounds.width);
      }
    }

    // Le portrait partagé garde le format story : il est rendu séparément
    // du DOM, avec le portrait déjà dimensionné en pixels pour les 1080px.
    const res = await page.request.get(`/retro/${year}/carte/gagnant`);
    expect(res.status()).toBe(200);
    const png = await res.body();
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(1080);
    expect(png.readUInt32BE(20)).toBe(1920);
  } finally {
    await db.play.deleteMany({ where: { id: { in: plays } } });
    await db.player.delete({ where: { id: player.id } });
    await db.$disconnect();
  }
});
