// Parcours owner : login → création d'un jeu manuel → visible en
// bibliothèque. Couvre l'auth et la chaîne formulaire → action → DB → liste.

import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

test("l'owner se connecte et ajoute un jeu manuellement", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();

  // Connecté : on atterrit sur l'espace owner.
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  // Création manuelle d'un jeu (nom unique par run).
  const gameName = `Jeu E2E ${Date.now().toString(36).slice(-5)}`;
  await page.goto("/library/new/manual");
  await page.getByLabel(/nom/i).first().fill(gameName);
  await page.getByRole("button", { name: /enregistrer|créer|ajouter/i }).first().click();

  // Redirigé vers la fiche du jeu créé.
  await expect(
    page.getByRole("heading", { name: gameName }).first(),
  ).toBeVisible({ timeout: 15_000 });

  // Et le jeu apparaît dans la bibliothèque.
  await page.goto("/library");
  await expect(page.getByText(gameName).first()).toBeVisible();
});
