import { expect, test } from "@playwright/test";
import { loginAsOwner } from "./helpers";

test("la table conserve le choix quand l’effectif change et donne accès aux règles", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await loginAsOwner(page);
  await page.goto("/");
  const table = page.getByRole("region", { name: "La table", exact: true });
  await expect(table).toHaveCount(0);
  await page.goto("/jouer");
  await expect(table).toBeVisible();
  await page.waitForLoadState("networkidle");

  const quick = table.getByRole("button", { name: "Jouer maintenant", exact: true });
  if (await quick.isVisible()) await quick.click();
  const players = table.getByRole("combobox", { name: "Joueurs", exact: true });
  await players.selectOption("4");
  await table.getByRole("button", { name: "Retenir ce jeu" }).click();
  const title = await table.getByRole("heading", { level: 2 }).textContent();
  await players.selectOption("20");
  await expect(table.getByRole("status")).toContainText("reste ton choix");
  await players.selectOption("4");
  await expect(table.getByRole("heading", { level: 2 })).toHaveText(title ?? "");
  await table.getByRole("link", { name: "Ouvrir les règles" }).click();
  await expect(page).toHaveURL(/\/library\/[^/?]+\?onglet=regles/);

  await page.goto("/jouer");
  await page.getByRole("link", { name: "Suggestion classique dans la ludothèque" }).click();
  await expect(page).toHaveURL(/accueil=classique/);
  await expect(table).toHaveCount(0);
  await page.goto("/jouer");
  await expect(table).toBeVisible();
});
