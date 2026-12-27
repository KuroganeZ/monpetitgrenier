// Parcours « Guide des règles » : le propriétaire importe un guide JSON sur
// un jeu, le retrouve depuis la fiche, cherche un terme présent seulement
// dans le détail, suit un lien interne ; puis un invité de la soirée
// consulte le même guide via le lien de soirée.
//
// Le guide importé est e2e/fixtures/guide-exemple.json (fictif), le même
// que celui des tests unitaires.

import path from "node:path";
import { expect, test } from "@playwright/test";
import { E2E_NIGHT_SHARECODE, E2E_OWNER } from "./global-setup";
import { chooseGuideFile } from "./helpers";
import { dragLeft } from "./swipe-helpers";

const FIXTURE = path.resolve("e2e/fixtures/guide-exemple.json");

test("importer un guide, chercher, naviguer — puis le consulter en invité", async ({
  page,
  browser,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  // Le jeu seedé « E2E Catan » est proposé à la soirée E2E. Son id se lit
  // sur le lien « Nouvelle partie » (même méthode que aid-deck.spec.ts).
  await page.goto("/parties/nouvelle");
  const href = await page
    .getByRole("link", { name: /E2E Catan/ })
    .first()
    .getAttribute("href");
  const gameId = new URL(href ?? "", page.url()).searchParams.get("jeu")!;
  const gameUrl = `/library/${gameId}`;

  // Onglet Règles → import.
  await page.goto(`${gameUrl}?onglet=regles`);
  await page.getByRole("link", { name: /Importer le guide/ }).click();
  await chooseGuideFile(page, FIXTURE, "Jeu d'exemple");
  await page.getByRole("button", { name: /Enregistrer le guide|Remplacer le guide actuel/ }).click();
  await page.waitForURL(`**/library/${gameId}/guide`);

  // Guide partiel et brouillon : annoncé clairement.
  await expect(page.getByText(/Guide partiel/)).toBeVisible();

  // Retrouvé depuis la fiche.
  await page.goto(`${gameUrl}?onglet=regles`);
  await page.getByRole("link", { name: "Apprendre" }).click();
  await expect(page.getByRole("heading", { name: "Les thèmes" })).toBeVisible();
  // Une tuile de thème mène à ses fiches.
  await page.getByRole("link", { name: /Actions/ }).first().click();
  await expect(page.getByRole("heading", { name: "Actions" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Récolter/ })).toBeVisible();
  await page.getByRole("link", { name: "Toutes les règles" }).click();
  await expect(page.getByRole("heading", { name: "Les thèmes" })).toBeVisible();

  // Recherche d'un terme présent seulement dans le détail.
  await page.getByLabel("Rechercher dans le guide").fill("panier percé");
  await page.getByRole("button", { name: "Chercher" }).click();
  await expect(page.getByText("Trouvé dans le détail")).toBeVisible();
  await page.getByRole("link", { name: /Récolter/ }).click();

  // La fiche s'ouvre sur l'onglet « Le détail » ; l'essentiel est à un
  // onglet, l'exemple a le sien.
  await expect(page.getByRole("heading", { level: 1, name: "Récolter" })).toBeVisible();
  await expect(page.getByText(/panier percé/)).toBeVisible();
  const tabs = page.getByRole("navigation", { name: "Niveau de lecture" });
  await tabs.getByRole("link", { name: "Exemple" }).click();
  await expect(page.getByText("Alice prend deux pommes, dont une dorée.")).toBeVisible();
  await tabs.getByRole("link", { name: "L'essentiel" }).click();
  await expect(page.getByText("Jamais plus de 5 pommes en main.")).toBeVisible();
  await expect(page.getByText(/Livret · Actions · p\. 4, 5/)).toBeVisible();

  // Lien interne « Voir aussi ».
  await page.getByRole("navigation", { name: "Sections du guide", exact: true }).waitFor();
  await page.getByRole("link", { name: "But du jeu" }).last().click();
  await expect(page.getByRole("heading", { level: 1, name: "But du jeu" })).toBeVisible();

  // « En partie » : la boucle de jeu mène à sa fiche.
  await page.getByRole("navigation", { name: "Sections du guide", exact: true }).getByRole("link", { name: "En partie" }).click();
  await expect(page.getByRole("heading", { name: "Mon tour" })).toBeVisible();
  const search = page.getByRole("search");
  await search.getByRole("searchbox").fill("recolter");
  await expect(search.getByRole("link", { name: /Récolter/ })).toBeVisible();
  await search.getByRole("searchbox").press("Escape");
  await expect(search.getByRole("link")).toHaveCount(0);
  await expect(search.getByRole("searchbox")).toHaveValue("recolter");
  await page.getByRole("link", { name: /Récolter, puis échanger/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Récolter" })).toBeVisible();

  // Invité : même guide via le lien de soirée, sans compte.
  const guest = await browser.newContext();
  const guestPage = await guest.newPage();
  await guestPage.goto(`/n/${E2E_NIGHT_SHARECODE}/jeux/${gameId}?onglet=regles`);
  // Le chemin de Griotte : chapitre 1 (une carte, pas de question).
  await guestPage.getByRole("link", { name: "Parcours complet" }).click();
  await expect(guestPage.getByRole("heading", { name: "Le chemin" })).toBeVisible();
  await guestPage.getByRole("link", { name: "Commencer le chapitre" }).click();
  await expect(guestPage.getByRole("heading", { name: "Le but" })).toBeVisible();
  await guestPage.getByRole("button", { name: "C'est parti !" }).click();
  await expect(guestPage.getByText(/On gagne avec le plus/)).toBeVisible();
  const swipeCard = guestPage.locator("article[data-reading-paper]");
  // Pincement/annulation ne doivent jamais terminer le chapitre.
  for (const end of ["pointercancel", "second-touch"] as const) {
    await dragLeft(swipeCard, end);
    await expect(guestPage.getByText(/On gagne avec le plus/)).toBeVisible();
    await expect(guestPage.getByRole("button", { name: "Terminer le chapitre" })).toBeVisible();
  }
  await guestPage.getByRole("button", { name: "Terminer le chapitre" }).click();
  await expect(guestPage.getByRole("heading", { name: /Bravo/ })).toBeVisible();

  // Chapitre 2 lu en fiches entières : la barre de parcours.
  await guestPage.getByRole("link", { name: "Chapitre suivant" }).click();
  await expect(guestPage.getByRole("heading", { name: "Jouer" })).toBeVisible();
  await guestPage.getByRole("link", { name: "Lire les fiches entières plutôt" }).click();
  await expect(guestPage.getByText("Étape 2 sur 3")).toBeVisible();
  await guestPage.getByRole("link", { name: /Fin de partie/ }).last().click();
  await expect(guestPage.getByRole("heading", { level: 1, name: "Fin de partie" })).toBeVisible();

  // Chapitre 2 en cartes, puis la question : « Pas tout à fait » met la
  // fiche dans « À revoir ».
  await guestPage.getByRole("navigation", { name: "Sections du guide", exact: true }).getByRole("link", { name: "Apprendre" }).click();
  await guestPage.getByRole("link", { name: "Commencer le chapitre" }).click();
  await guestPage.getByRole("button", { name: "C'est parti !" }).click();
  await dragLeft(swipeCard, "pointerup");
  await guestPage.getByRole("button", { name: "Noté !" }).click();
  await guestPage.getByRole("button", { name: "Étape suivante" }).click();
  await guestPage.getByRole("button", { name: "Noté ! À la question" }).click();
  await expect(guestPage.getByText("Le verger est vide : que se passe-t-il ?")).toBeVisible();
  await guestPage.getByRole("button", { name: "Retourner la carte" }).click();
  await expect(guestPage.getByText("La partie se termine.")).toBeVisible();
  await guestPage.getByRole("button", { name: /Pas tout à fait/ }).click();
  // Le bandeau de verdict, puis la fin du chapitre.
  await expect(guestPage.getByText("Pas grave !")).toBeVisible();
  await guestPage.getByRole("button", { name: "Terminer le chapitre" }).click();
  await expect(guestPage.getByRole("heading", { name: /Bravo/ })).toBeVisible();
  await guestPage.getByRole("link", { name: "Retour au chemin" }).click();
  await expect(guestPage.getByRole("heading", { name: "À revoir" })).toBeVisible();
  await expect(guestPage.getByRole("link", { name: /Fin de partie/ })).toBeVisible();
  // Le chemin a avancé : `?fini` est retiré de l'adresse une fois l'animation jouée.
  await expect(guestPage).not.toHaveURL(/fini=/);

  // « En partie » sans Griotte : le bot est réservé au propriétaire.
  await guestPage.getByRole("navigation", { name: "Sections du guide", exact: true }).getByRole("link", { name: "En partie" }).click();
  await expect(guestPage.getByRole("heading", { name: "Mon tour" })).toBeVisible();
  const quick = guestPage.getByRole("search");
  await quick.getByRole("searchbox").fill("recolter");
  await expect(quick.getByRole("link", { name: /Récolter/ })).toHaveAttribute("href", /^\/n\//);
  await expect(guestPage.getByRole("link", { name: /Demand(er|e) à Griotte/ })).toHaveCount(0);
  // Pas de lien de gestion pour l'invité.
  await expect(guestPage.getByRole("link", { name: "Remplacer le guide" })).toHaveCount(0);
  await guest.close();
});
