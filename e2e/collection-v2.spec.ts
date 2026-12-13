import { expect, test } from "@playwright/test";
import { loginAsOwner } from "./helpers";

test("envie privée puis rattachement réversible avec le souvenir", async ({ page }) => {
  await loginAsOwner(page);
  const title = "Boîte " + Date.now();
  await page.goto("/listes?liste=envies");
  await page.getByLabel("Titre souhaité").fill(title);
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  const wish = page.locator("article").filter({ hasText: title });
  await expect(wish).toBeVisible();
  await wish.getByText("Retirer des envies").click();
  await expect(wish).toHaveCount(0);

  await page.goto("/parties/nouvelle?hors=1&titre=" + encodeURIComponent(title));
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Prénom du joueur").first().fill("Camille");
  await page.getByLabel(/Un souvenir de la partie/).fill(title);
  await page.getByRole("button", { name: "Enregistrer la partie" }).click();
  await expect(page).toHaveURL(/history.*filtre=hors/);
  const play = page.locator("li").filter({ has: page.locator("blockquote", { hasText: title }) }).first();
  await play.getByText("J’ai acheté ce jeu").click();
  const card = page.locator("article").filter({ hasText: title });
  const box = card.getByLabel("Boîte de destination");
  const option = box.locator("option").filter({ hasText: "E2E Catan" }).first();
  await box.selectOption(await option.getAttribute("value") ?? "");
  await card.getByLabel("Je confirme cette édition").check();
  await card.getByText("Rattacher 1 partie", { exact: true }).click();
  await expect(card).toContainText("E2E Catan");
  await card.getByRole("link", { name: /E2E Catan/ }).click();
  await expect(play).toContainText("Camille");
  await play.getByText(/Partie rattachée/).click();
  await card.getByLabel(/Remettre ces parties/).check();
  await card.getByText("Annuler le rattachement").click();
  await expect(card.getByLabel("Boîte de destination")).toBeVisible();
  await page.goto("/history?filtre=hors");
  await expect(play).toContainText("Camille");
});
