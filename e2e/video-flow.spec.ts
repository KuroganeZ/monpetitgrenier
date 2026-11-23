// Vidéos des règles : le propriétaire colle un lien YouTube dans l'onglet
// « Règles », la vidéo apparaît, puis il la retire. On ne lance pas la
// lecture : elle chargerait YouTube, hors du périmètre du test.

import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

test("l'owner ajoute puis retire une vidéo des règles", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  // Un jeu neuf : sa liste de vidéos est vide.
  const gameName = `Vidéo E2E ${Date.now().toString(36).slice(-5)}`;
  await page.goto("/library/new/manual");
  await page.getByLabel(/nom/i).first().fill(gameName);
  await page.getByRole("button", { name: "Ranger dans le grenier" }).first().click();
  await page.getByRole("link", { name: gameName }).click();
  await expect(page.getByRole("heading", { name: gameName }).first()).toBeVisible({
    timeout: 15_000,
  });
  await page.goto(`${page.url().split("?")[0]}?onglet=regles`);

  const url = page.getByLabel("Lien YouTube");
  // Un lien qui n'est pas YouTube est refusé avant l'envoi.
  await url.fill("https://vimeo.com/123456");
  await expect(page.getByText("Ce n'est pas un lien de vidéo ou de playlist YouTube.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ajouter la vidéo" })).toBeDisabled();

  await url.fill("https://youtu.be/dQw4w9WgXcQ");
  await page.getByLabel("Titre (facultatif)").fill("Explication express");
  await page.getByRole("button", { name: "Ajouter la vidéo" }).click();

  await expect(page.getByText("Explication express")).toBeVisible();
  await expect(page.getByRole("button", { name: "Lire la vidéo" })).toBeVisible();
  // Rien n'est demandé à YouTube avant le toucher.
  await expect(page.locator("iframe")).toHaveCount(0);

  await page.getByRole("button", { name: "Retirer « Explication express »" }).click();
  await expect(page.getByText("Explication express")).toHaveCount(0);
});
