// Parcours owner : login → création d'un jeu manuel → visible en
// bibliothèque. Couvre l'auth et la chaîne formulaire → action → DB → liste.
// Puis l'enchaînement « X est rangé · Ajouter une extension » : le jeu
// suivant est lié au premier.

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
  await page.getByRole("button", { name: "Ranger dans le grenier" }).first().click();

  // Retour sur la recherche ; le nom, dans le message, mène à la fiche.
  await page.getByRole("link", { name: gameName }).click();
  await expect(
    page.getByRole("heading", { name: gameName }).first(),
  ).toBeVisible({ timeout: 15_000 });

  // Et le jeu apparaît dans la bibliothèque. Dans la collection elle-même :
  // un jeu neuf figure aussi dans « À ressortir », repliée par défaut.
  await page.goto("/library");
  await expect(
    page.locator("[data-selection-root]").getByText(gameName).first(),
  ).toBeVisible();
});

test("après un ajout, « Ajouter une extension » lie le jeu suivant", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  const suffix = Date.now().toString(36).slice(-5);
  const baseName = `Base ${suffix}`;
  const extName = `Extension ${suffix}`;

  await page.goto("/library/new/manual");
  await page.getByLabel(/nom/i).first().fill(baseName);
  await page.getByRole("button", { name: "Ranger dans le grenier" }).click();
  await page.getByRole("button", { name: "Ajouter une extension" }).click();

  // Mode extension : le bandeau suit jusqu'à la saisie à la main.
  await expect(page.getByText(`Extension de ${baseName}`)).toBeVisible();
  await page.getByRole("link", { name: "Saisir à la main" }).click();
  await expect(page.getByText(`Extension de ${baseName}`)).toBeVisible();
  await page.getByLabel(/nom/i).first().fill(extName);
  await page.getByRole("button", { name: "Ranger dans le grenier" }).click();

  // Sur la fiche de l'extension, le lien vers son jeu de base.
  await page.getByRole("link", { name: extName }).click();
  await expect(page.getByRole("heading", { name: extName }).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole("link", { name: baseName }).first()).toBeVisible();
});
