// Parcours « envies » : sur l'accueil, une pastille filtre la collection,
// reste posée, et se retire d'un second toucher.
//
// Les envies remplacent le rayon « Vite fait » : ce sont de simples liens
// vers les filtres de la ludothèque (cf. lib/envies.ts). Le jeu du seed
// (Catan, 3 à 4 joueurs) ne se joue pas à deux : l'envie « À 2 » n'est
// proposée que si un jeu y répond, d'où le jeu créé ici.

import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

test("une envie se pose, compte juste, puis se retire", async ({ page }) => {
  await page.setViewportSize({width:1280,height:900});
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

  // Le questionnaire vit dans Jouer ; les critères rapides du catalogue
  // restent combinables dans leur panneau compact.
  await expect(envies.getByRole("button", { name: "Choisis pour moi" })).toHaveCount(0);
  await envies.locator("summary").click();

  await envies.getByRole("link", { name: /À 2/ }).click();
  await page.waitForURL((u) => u.searchParams.get("players") === "2");
  expect(new URL(page.url()).searchParams.get("hideExt")).toBe("1");
  // L'envie reste sous les yeux, posée, et le jeu est dans les résultats.
  const a2 = envies.getByRole("link", { name: /À 2/ });
  await expect(a2).toHaveAttribute("aria-current", "true");
  await expect(page.getByText(gameName).first()).toBeVisible();

  // Le jeu n'a pas de durée : « En 30 min » ne le compte pas, et la
  // ludothèque propose de compléter sa fiche.
  await page.goto("/?incomplet=1&q=" + encodeURIComponent(gameName));
  await expect(page.getByText(gameName).first()).toBeVisible();
  await page.goto(
    "/?maxDuration=30&connus=1&q=" + encodeURIComponent(gameName),
  );
  await expect(page.getByText("Aucun jeu ne correspond")).toBeVisible();

  // Un second toucher retire l'envie et rend toute la ludothèque.
  await page.goto("/?players=2&hideExt=1");
  await envies.getByRole("link", { name: /À 2/ }).click();
  await page.waitForURL((u) => !u.searchParams.has("players"));
  expect(new URL(page.url()).searchParams.has("hideExt")).toBe(false);
});
