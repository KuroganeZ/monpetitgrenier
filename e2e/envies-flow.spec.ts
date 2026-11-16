// Parcours « envies » : sur l'accueil, un raccourci mène à la collection
// déjà filtrée, et sa pastille se retire d'un toucher.
//
// Les envies remplacent le rayon « Vite fait » : ce sont de simples liens
// vers les filtres de la ludothèque (cf. lib/envies.ts). Le jeu du seed
// (Catan, 3 à 4 joueurs) ne se joue pas à deux : l'envie « À 2 » n'est
// proposée que si un jeu y répond, d'où le jeu créé ici.

import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

test("une envie filtre la collection, puis se retire", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  // Un jeu manuel : 2 à 4 joueurs par défaut, donc jouable à deux.
  const gameName = `Envie ${Date.now().toString(36).slice(-5)}`;
  await page.goto("/library/new/manual");
  await page.getByLabel(/nom/i).first().fill(gameName);
  await page
    .getByRole("button", { name: "Ranger dans le grenier" })
    .first()
    .click();
  await expect(page.getByRole("link", { name: gameName })).toBeVisible();

  await page.goto("/");
  const envies = page.getByRole("navigation", { name: "Une envie ?" });
  await expect(envies).toBeVisible();
  // L'ancien rayon a disparu.
  await expect(page.getByText(/Vite fait/)).toHaveCount(0);

  await envies.getByRole("link", { name: /À 2/ }).click();
  await page.waitForURL((u) => u.searchParams.get("players") === "2");
  expect(new URL(page.url()).searchParams.get("status")).toBe("owned");
  // On est dans les résultats : les envies s'effacent, le jeu est là.
  await expect(envies).toHaveCount(0);
  await expect(page.getByText(gameName).first()).toBeVisible();

  // La pastille « 2 joueurs » retire le filtre.
  await page.getByRole("button", { name: /Retirer.*2 joueurs/ }).click();
  await page.waitForURL((u) => !u.searchParams.has("players"));
});
