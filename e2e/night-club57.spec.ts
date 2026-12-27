// R14 : le programme prévu n'est pas le résultat et les invités peuvent
// consulter les fiches sans prendre part au vote. Base E2E jetable uniquement.
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";
import { loginAsOwner } from "./helpers";

test("Club 57 : soirées, programme, résultats, consultation invitée et vote indépendant", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const key = Date.now().toString(36);
  const code = `r14-${key}`;
  const archiveCode = `r14-past-${key}`;
  const slugs = ["port", "carte", "secret"].map(s => `r14-${s}-${key}`);
  const portName = `R14 Port ${key}`;
  const cardName = `R14 Carte ${key}`;
  const privateMarker = "PRIVE-R14-SYNTHETIQUE";
  const future = `R14 Équipage ${key}`;
  const past = `R14 Souvenir ${key}`;
  try {
    const owner = await db.user.findUniqueOrThrow({ where: { email: E2E_OWNER.email } });
    const [port, card, secret] = await Promise.all(slugs.map((slug, i) => db.game.create({ data: {
      name: [portName, cardName, `R14 Secret ${key}`][i], slug, minPlayers: 2, maxPlayers: 4,
      durationMin: 30, durationMax: 60, storageLocation: privateMarker,
    } })));
    const guide = JSON.parse(readFileSync("e2e/fixtures/guide-v2.json", "utf8"));
    await db.rulesGuide.createMany({ data: [port.id, secret.id].map(gameId => ({ gameId, content: guide })) });
    const [night, archive] = await Promise.all([
      db.night.create({ data: { ownerId: owner.id, shareCode: code, title: future, date: new Date(Date.now() + 2 * 86400000), nightGames: { create: [{ gameId: port.id }, { gameId: card.id }] } } }),
      db.night.create({ data: { ownerId: owner.id, shareCode: archiveCode, title: past, date: new Date(Date.now() - 3 * 86400000), nightGames: { create: [{ gameId: port.id, wasPlayed: true }, { gameId: card.id }] } } }),
    ]);
    await loginAsOwner(page);
    await page.goto("/nights");
    await expect(page.getByRole("main").getByRole("link", { name: "Nouvelle soirée" })).toHaveCount(1);
    await expect(page.getByRole("region", { name: "Soirées à venir" })).toContainText(future);
    await expect(page.getByRole("region", { name: "Soirées à venir" })).not.toContainText(past);
    await page.getByRole("searchbox", { name: "Rechercher une soirée" }).fill("equipage");
    await page.getByRole("button", { name: "Rechercher", exact: true }).click();
    await expect(page.getByRole("region", { name: "Soirées à venir" })).toContainText(future);
    await page.getByRole("link", { name: /Passées ·/ }).click();
    await expect(page.getByRole("searchbox")).toHaveValue("equipage");
    await page.getByRole("link", { name: "Tout afficher" }).click();
    await expect(page.getByRole("region", { name: "Soirées passées" })).toContainText(past);
    await page.goto(`/nights/${night.id}`);
    await expect(page.getByRole("region", { name: "Au programme" })).toContainText(portName);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: `Retenir ${portName}` }).click();
    await expect(page.getByRole("region", { name: "Jeu retenu", exact: true })).toContainText(portName);
    await expect(page.getByRole("region", { name: "Autres propositions" })).toContainText(cardName);
    await expect(page.getByRole("region", { name: "Parties jouées" })).not.toContainText(portName);
    await page.goto(`/nights/${archive.id}`);
    const results = page.getByRole("region", { name: "Parties jouées" });
    await expect(results).toContainText(portName);
    await expect(results).not.toContainText(cardName);
    await expect(page.getByRole("region", { name: "Programme prévu" })).toContainText(cardName);
    const before = await page.locator("[aria-label='Parties jouées']").evaluate(el => Boolean(el.compareDocumentPosition(document.querySelector("[aria-label='Programme prévu']")!) & Node.DOCUMENT_POSITION_FOLLOWING));
    expect(before).toBe(true);
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: width === 390 ? "dark" : "light", reducedMotion: "reduce" });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }

    const guest = await browser.newPage({ viewport: { width: 390, height: 844 } });
    try {
      await guest.goto(`/n/${code}`);
      const fiche = guest.getByRole("link", { name: `Voir la fiche de ${portName}` });
      const rules = guest.getByRole("link", { name: `Consulter les règles de ${portName}` });
      await expect(fiche).toBeVisible();
      await expect(rules).toBeVisible();
      await expect(guest.getByRole("link", { name: `Consulter les règles de ${cardName}` })).toHaveCount(0);
      await expect(guest.getByRole("button", { name: /Voter pour ce jeu/ })).toHaveCount(0);
      await fiche.click();
      await expect(guest).toHaveURL(new RegExp(`/n/${code}/jeux/${port.id}$`));
      await expect(guest.getByRole("heading", { level: 1 })).toContainText(portName);
      expect(await guest.content()).not.toContain(privateMarker);
      await guest.goto(`/n/${code}`);
      await rules.click();
      await expect(guest).toHaveURL(new RegExp(`/n/${code}/jeux/${port.id}/guide$`));
      await expect(guest.getByRole("heading", { level: 1 })).toBeVisible();
      for (const suffix of ["", "/guide"]) {
        await guest.goto(`/n/${code}/jeux/${secret.id}${suffix}`);
        await expect(guest.getByRole("heading", { name: "Soirée introuvable" })).toBeVisible();
      }
      await guest.goto(`/n/${code}`);
      await guest.getByPlaceholder("Ton prénom").fill("Lou R14");
      await guest.getByRole("button", { name: "Rejoindre la soirée" }).click();
      await expect(fiche).toBeVisible();
      await expect(guest.getByRole("button", { name: /Voter pour ce jeu/ })).toHaveCount(0);
      await guest.getByRole("button", { name: "Oui", exact: true }).click();
      const vote = guest.locator(`[data-guest-proposal='${port.id}']`).getByRole("button", { name: /Voter pour ce jeu/ });
      await expect(vote).toBeVisible();
      expect(await db.vote.count({ where: { nightGame: { nightId: night.id } } })).toBe(0);
      await vote.click();
      await expect(guest.locator(`[data-guest-proposal='${port.id}']`).getByRole("button", { name: /Voté/ })).toHaveAttribute("aria-pressed", "true");
      await guest.reload();
      await expect(guest.locator(`[data-guest-proposal='${port.id}']`).getByRole("button", { name: /Voté/ })).toHaveAttribute("aria-pressed", "true");
      expect(await db.vote.count({ where: { nightGame: { nightId: night.id } } })).toBe(1);
    } finally { await guest.close(); }
  } finally {
    await db.night.deleteMany({ where: { shareCode: { in: [code, archiveCode] } } });
    await db.game.deleteMany({ where: { slug: { in: slugs } } });
    await db.$disconnect();
  }
});
