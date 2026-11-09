// Sondage de date : une soirée créée avec plusieurs dates n'a pas de date
// décidée, partout où elle s'affiche.

import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

test("une soirée à plusieurs dates reste à choisir", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  const title = `Sondage ${Date.now().toString(36).slice(-5)}`;
  await page.goto("/nights/new");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Titre *").fill(title);
  await page.getByLabel("Date et heure *").fill("2027-03-06T19:30");
  await page
    .getByRole("button", { name: "Hésiter entre plusieurs dates" })
    .click();
  await page.getByLabel("Autre date 2").fill("2027-03-13T20:00");
  await page.getByRole("button", { name: "Créer la soirée" }).click();

  await page.waitForURL(/\/nights\/[^/]+$/);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText("à choisir").first()).toBeVisible();
  const nightUrl = page.url();

  // L'édition retrouve les deux dates, sans les décaler.
  await page.goto(`${nightUrl}/edit`);
  await expect(page.getByLabel("Date et heure *")).toHaveValue(
    "2027-03-06T19:30",
  );
  await expect(page.getByLabel("Autre date 2")).toHaveValue("2027-03-13T20:00");

  // En retirer une revient à une soirée classique : la date est décidée.
  await page.getByRole("button", { name: "Retirer la date 2" }).click();
  await page
    .getByRole("button", { name: "Enregistrer les modifications" })
    .click();
  await page.waitForURL(/\/nights\/[^/]+$/);
  await expect(page.getByText("à choisir")).toHaveCount(0);
});
