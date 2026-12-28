import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { AVATAR_COLORS } from "../src/lib/player-look";
import { loginAsOwner } from "./helpers";

test("Club 57 : la collection conserve chaque jeton et son secours", async ({ page }) => {
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const taken = await db.player.findMany({ select: { avatarDie: true, avatarColor: true } });
  const color = AVATAR_COLORS.find(c => !taken.some(p => (p.avatarDie === 8 || p.avatarDie === 20) && p.avatarColor === c.key));
  expect(color).toBeDefined();
  const suffix = randomUUID();
  const name = "Avatar recette " + suffix;
  const player = await db.player.create({ data: {
    name, nameKey: name.toLowerCase(), avatarDie: 8, avatarColor: color!.key,
  } });
  try {
    await loginAsOwner(page);
    const path = "/amis/" + player.id;
    const profile = page.getByRole("article", { name: "Profil de " + name });
    const face = profile.getByRole("img", { name: "Jeton de " + name }).locator("img");
    for (const [width, height] of [[320, 700], [390, 844], [1440, 1000]]) {
      await page.setViewportSize({ width, height });
      for (const colorScheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        await page.goto(path);
        await expect(face).toHaveAttribute("src", /\/avatars\/club57\/de-08\.webp$/);
        await expect.poll(() => face.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(256);
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      }
    }
    await profile.getByRole("button", { name: "Changer son jeton" }).click();
    const picker = profile.getByRole("region", { name: "Le jeton de " + name });
    await expect(picker.getByRole("button", { name: "Dé n° 8", exact: true })).toHaveAttribute("aria-pressed", "true");
    for (let die = 1; die <= 20; die++) {
      const file = "/avatars/club57/de-" + String(die).padStart(2, "0") + ".webp";
      const choice = picker.getByRole("button", { name: "Dé n° " + die, exact: true });
      await choice.scrollIntoViewIfNeeded();
      await expect(choice.locator("img")).toHaveAttribute("src", new RegExp(file.replace(".webp", "\\.webp") + "$"));
      await expect.poll(() => choice.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(256);
    }
    await picker.getByRole("button", { name: "Dé n° 20", exact: true }).click();
    await picker.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await expect.poll(async () => (await db.player.findUniqueOrThrow({ where: { id: player.id } })).avatarDie).toBe(20);
    const saved = await db.player.findUniqueOrThrow({ where: { id: player.id } });
    expect(saved.avatarColor).toBe(color!.key);
    await page.reload();
    await expect(face).toHaveAttribute("src", /\/avatars\/club57\/de-20\.webp$/);
    await expect.poll(() => face.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(256);

    // Une image Club 57 manquante doit afficher l'ancien dé du MÊME indice.
    const unavailable = "**/avatars/club57/de-20.webp";
    await page.route(unavailable, route => route.abort());
    await page.reload();
    await expect(face).toHaveAttribute("src", /\/avatars\/de-20\.webp$/);
    await expect.poll(() => face.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(256);
    expect((await db.player.findUniqueOrThrow({ where: { id: player.id } })).avatarDie).toBe(20);
    await page.unroute(unavailable);
    await page.reload();
    await expect(face).toHaveAttribute("src", /\/avatars\/club57\/de-20\.webp$/);
  } finally {
    await db.player.delete({ where: { id: player.id } });
    await db.$disconnect();
  }
});
