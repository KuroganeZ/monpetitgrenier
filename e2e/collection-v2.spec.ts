import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { E2E_OWNER } from "./global-setup";
import { loginAsOwner } from "./helpers";

test("archive privée puis rattachement réversible avec le souvenir", async ({ page }) => {
  await loginAsOwner(page);
  const title = "Boîte " + Date.now();
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const owner = await db.user.findUniqueOrThrow({ where: { email: E2E_OWNER.email } });
  const wish = await db.wish.create({ data: { userId: owner.id, title, key: title } });
  try {
    const before = await db.game.findMany({ select: { id: true }, orderBy: { id: "asc" } });
    await page.goto("/listes?liste=envies");
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    await expect(page.getByText("Retirer des envies")).toHaveCount(0);
    expect(await db.wish.findUnique({ where: { id: wish.id } })).toEqual(wish);
    expect(await db.game.findMany({ select: { id: true }, orderBy: { id: "asc" } })).toEqual(before);
  } finally {
    await db.wish.delete({ where: { id: wish.id } });
    await db.$disconnect();
  }
  await expect(page.getByText(/Archive privée en lecture seule/)).toBeVisible();
  await expect(page.getByLabel("Titre souhaité")).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Listes", exact: true }).getByText("Envies")).toHaveCount(0);

  await page.goto("/parties/nouvelle?hors=1&titre=" + encodeURIComponent(title));
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Prénom du joueur").first().fill("Camille");
  await page.getByLabel(/Un souvenir de la partie/).fill(title);
  await page.getByRole("button", { name: "Enregistrer la partie" }).click();
  await expect(page).toHaveURL(/history.*filtre=hors/);
  await page.reload(); // Évite le toast superposé depuis le formulaire précédent.
  const row = page.getByRole("button", { name: new RegExp("Détail : " + title) });
  const playId = await row.getAttribute("data-journal-play");
  expect(playId).toBeTruthy();
  await row.click();
  const play = page.getByRole("dialog", { name: "Détail de la partie" });
  await expect(play.locator("blockquote")).toContainText(title);
  await play.getByText("J’ai acheté ce jeu").click();
  const card = page.locator("article").filter({ hasText: title });
  const box = card.getByLabel("Boîte de destination");
  const option = box.locator("option").filter({ hasText: "E2E Catan" }).first();
  await box.selectOption(await option.getAttribute("value") ?? "");
  await card.getByLabel("Je confirme cette édition").check();
  await card.getByText("Rattacher 1 partie", { exact: true }).click();
  await expect(card).toContainText("E2E Catan");
  await card.getByRole("link", { name: /E2E Catan/ }).click();
  await page.locator(`[data-journal-play="${playId}"]`).click();
  await expect(play).toContainText("Camille");
  await expect(play.locator("blockquote")).toContainText(title);
  await play.getByText(/Partie rattachée/).click();
  await card.getByLabel(/Remettre ces parties/).check();
  await card.getByText("Annuler le rattachement").click();
  await expect(card.getByLabel("Boîte de destination")).toBeVisible();
  await page.goto("/history?filtre=hors");
  await page.locator(`[data-journal-play="${playId}"]`).click();
  await expect(play).toContainText("Camille");
  await expect(play.locator("blockquote")).toContainText(title);
});
