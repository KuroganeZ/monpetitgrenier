// Sélection multiple : choisir des jeux filtrés, puis « Déjà joué » sur
// tous d'un coup. Les boîtes perdent leur pastille « jamais sorti ».
//
// Couvre l'interception du toucher (une boîte coche au lieu d'ouvrir sa
// fiche), « Tout » (les résultats filtrés) et l'action en lot côté serveur.

import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

test("sélection multiple : deux jeux marqués déjà joués d'un coup", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  // Deux jeux neufs, au préfixe unique : la recherche n'affiche qu'eux.
  const prefix = `Lot ${Date.now().toString(36).slice(-5)}`;
  for (const suffix of ["A", "B"]) {
    await page.goto("/library/new/manual");
    await page.getByLabel(/nom/i).first().fill(`${prefix} ${suffix}`);
    await page
      .getByRole("button", { name: "Ranger dans le grenier" })
      .first()
      .click();
    // Rangé : retour sur la recherche, avec le message « X est rangé ».
    await expect(
      page.getByRole("link", { name: `${prefix} ${suffix}` }),
    ).toBeVisible({ timeout: 15_000 });
  }

  await page.goto(`/?view=grid&q=${encodeURIComponent(prefix)}`);
  const covers = page.locator("[data-selection-root] [data-cover-id]");
  await expect(covers).toHaveCount(2);
  await expect(page.getByText("Jamais sorti")).toHaveCount(2);

  // En mode sélection, toucher une boîte la coche sans ouvrir sa fiche.
  await page.getByRole("button", { name: "Sélectionner" }).click();
  await covers.first().click();
  await expect(page.getByText("1 jeu sélectionné").first()).toBeVisible();
  await expect(page).toHaveURL(/[?&]q=/);

  // « Tout » prend les résultats affichés, puis « Déjà joué » sur les deux.
  await page.getByRole("button", { name: "Tout (2)" }).click();
  // .first() : le texte est aussi annoncé aux lecteurs d'écran (sr-only).
  await expect(page.getByText("2 jeux sélectionnés").first()).toBeVisible();
  await page
    .getByRole("toolbar")
    .getByRole("button", { name: "Déjà joué" })
    .click();
  await expect(
    page.getByText("2 jeux marqués déjà joués").first(),
  ).toBeVisible();
  await expect(page.getByText("Jamais sorti")).toHaveCount(0);

  // Même sélection, rangée au même endroit d'un coup.
  await page
    .getByRole("toolbar")
    .getByRole("button", { name: "Rangement" })
    .click();
  await page.getByLabel("Rangement", { exact: true }).fill("Étagère du test");
  await page.getByRole("button", { name: "Ranger" }).click();
  await expect(
    page.getByText("2 jeux rangés : Étagère du test").first(),
  ).toBeVisible();

  // Puis la même note pour les deux.
  await page
    .getByRole("toolbar")
    .getByRole("button", { name: "Noter" })
    .click();
  await page.getByRole("textbox", { name: /Note précise/ }).fill("8,5");
  await page.getByRole("button", { name: "Valider la note précise" }).click();
  await page.getByRole("button", { name: "Appliquer" }).click();
  await expect(page.getByText("2 jeux notés 8,5/10").first()).toBeVisible();

  // Enfin, suppression confirmée : la recherche ne trouve plus rien.
  await page
    .getByRole("toolbar")
    .getByRole("button", { name: "Supprimer" })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Supprimer" })
    .click();
  await expect(page.getByText("2 jeux supprimés").first()).toBeVisible();
  await expect(covers).toHaveCount(0);
});
