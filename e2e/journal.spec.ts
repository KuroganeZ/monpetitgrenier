import { expect, test } from "@playwright/test";
import { loginAsOwner } from "./helpers";

test("partie chez des amis, souvenir et réutilisation hors collection", async ({ page }) => {
  await loginAsOwner(page);
  const title = "Aurore " + Date.now();
  await page.goto("/parties/nouvelle");
  await page.getByRole("link", { name: /Jeu hors collection/ }).click();
  await page.getByLabel("Nom du jeu").fill(title);
  await page.getByRole("button", { name: "Continuer" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Prénom du joueur").first().fill("Camille");
  await page.getByLabel(/Un souvenir de la partie/).fill("Un dernier tour mémorable");
  await page.getByRole("button", { name: "Enregistrer la partie" }).click();
  await expect(page).toHaveURL(/history.*filtre=hors/);
  await page.reload();
  const card = page.locator("li").filter({ hasText: title }).filter({ hasText: "Un dernier tour mémorable" }).first();
  await expect(card).toContainText("Ailleurs");
  await card.getByRole("link", { name: "Rejouer" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await page.goto("/parties/nouvelle");
  await expect(page.getByText(title, { exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: /Jeu hors collection/ }).click();
  await page.getByLabel("Nom du jeu").fill(title.toUpperCase());
  await page.getByRole("button", { name: "Continuer" }).click();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
});
