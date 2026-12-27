// Prêt d'un jeu, puis retour avec une note : elle reste sur la fiche du
// jeu jusqu'à ce qu'on la marque réglée.

import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

test("un retour de prêt avec une note", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  const name = `Prêt ${Date.now().toString(36).slice(-5)}`;
  await page.goto("/library/new/manual");
  await page.getByLabel(/nom/i).first().fill(name);
  await page
    .getByRole("button", { name: "Ranger dans le grenier" })
    .first()
    .click();
  const link = page.getByRole("link", { name });
  await expect(link).toBeVisible({ timeout: 15_000 });
  await link.click();
  await page.waitForURL(/\/library\/[^/?]+/);
  await page.waitForLoadState("networkidle");

  await page.getByLabel("Plus d'actions").click();
  await page.getByRole("button", { name: "Prêter…" }).click();
  await page.getByPlaceholder("Un prénom").fill("Sacha");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Prêter" })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Plus d'actions").click();
  await page.getByRole("button", { name: /Marquer comme rendu/ }).click();
  await page.getByLabel("Note (facultative)").fill("Manque 2 cartes");
  await page.getByRole("dialog").getByRole("button", { name: "Rendu" }).click();

  await expect(page.getByText("Manque 2 cartes")).toBeVisible();
  await expect(page.getByText(/Revenu de chez Sacha/)).toBeVisible();
  // Le menu d'actions change après le retour et ne doit pas rester
  // au-dessus de la note qui vient d'apparaître.
  const menu = page.getByLabel("Plus d'actions");
  await expect(menu.locator("..")).not.toHaveAttribute("open", "");
  await expect(menu).toBeFocused();
  await page.getByRole("button", { name: "C'est réglé" }).click({ trial: true });
  await page.getByRole("button", { name: "C'est réglé" }).click();
  await expect(page.getByText("Manque 2 cartes")).toHaveCount(0);
});
