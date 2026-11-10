// Parcours ludothèque : un vieux jeu marqué « déjà joué, sans date » perd
// sa pastille « jamais sorti », et le tableau garde les colonnes choisies.
//
// Couvre les deux réglages qui passent par une Server Action puis un
// rendu serveur : le drapeau Game.playedBefore (base) et le cookie des
// colonnes (relu au rechargement).

import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

test("déjà joué sans date, puis tableau aux colonnes choisies", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  // Un jeu neuf (nom unique par run) : jamais sorti.
  const gameName = `Vieux jeu ${Date.now().toString(36).slice(-5)}`;
  await page.goto("/library/new/manual");
  await page.getByLabel(/nom/i).first().fill(gameName);
  await page
    .getByRole("button", { name: "Ranger dans le grenier" })
    .first()
    .click();
  // Retour sur la recherche ; le message « X est rangé » mène à la fiche.
  await page.getByRole("link", { name: gameName }).click();
  await expect(
    page.getByRole("heading", { name: gameName }).first(),
  ).toBeVisible({
    timeout: 15_000,
  });
  const gameUrl = new URL(page.url()).pathname;

  const cover = page.locator(`a[href="${gameUrl}"]`).first();
  await page.goto(`/?view=grid&q=${encodeURIComponent(gameName)}`);
  await expect(cover.getByText("Jamais sorti")).toHaveCount(1);

  // « J'y ai déjà joué, sans date » depuis l'onglet des parties.
  await page.goto(`${gameUrl}?onglet=parties`);
  await page
    .getByRole("button", { name: "J'y ai déjà joué, sans date" })
    .click();
  await expect(page.getByText("avant de tenir le journal")).toBeVisible();

  // La pastille a disparu de la ludothèque.
  await page.goto(`/?view=grid&q=${encodeURIComponent(gameName)}`);
  await expect(cover).toBeVisible();
  await expect(cover.getByText("Jamais sorti")).toHaveCount(0);

  // Tableau, la vue par défaut : on ajoute « Dernière partie », on retire
  // « Tags ».
  await page.goto(`/?q=${encodeURIComponent(gameName)}`);
  await page.getByRole("button", { name: "Colonnes" }).click();
  await page.getByLabel("Dernière partie").check();
  await page.getByLabel("Tags").uncheck();
  await page.getByRole("button", { name: "Terminé" }).click();

  const headers = page.getByRole("columnheader");
  await expect(headers.filter({ hasText: "Dernière partie" })).toHaveCount(1);
  await expect(headers.filter({ hasText: "Tags" })).toHaveCount(0);
  await expect(
    page.getByRole("cell", { name: "Avant le journal" }),
  ).toBeVisible();

  // Le choix survit au rechargement (cookie relu par le serveur).
  await page.reload();
  await expect(headers.filter({ hasText: "Dernière partie" })).toHaveCount(1);
  await expect(headers.filter({ hasText: "Tags" })).toHaveCount(0);

  // Un clic sur un en-tête trie par cette colonne, un second inverse.
  const nameHeader = headers.filter({ hasText: "Jeu" });
  await nameHeader.getByRole("link").click();
  await page.waitForURL(/sort=nom/);
  await expect(nameHeader).toHaveAttribute("aria-sort", "ascending");
  await nameHeader.getByRole("link").click();
  await page.waitForURL(/ordre=inverse/);
  await expect(nameHeader).toHaveAttribute("aria-sort", "descending");

  // Toute la ligne ouvre la fiche, pas seulement le nom.
  await page.getByRole("cell", { name: "Avant le journal" }).click();
  await page.waitForURL((u) => u.pathname === gameUrl);
});

test("le panneau Filtres n'applique ses choix qu'à la fermeture", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  await page.goto("/");
  await page.getByRole("button", { name: /^Filtres/ }).click();
  // Les sections non réglées sont repliées : on déplie « Type ».
  await page.getByRole("dialog").getByText("Type", { exact: true }).click();
  const box = page.getByRole("dialog").getByLabel("Masquer les extensions");
  await box.check();
  // Cochée tout de suite, sans aller-retour serveur : l'URL n'a pas bougé.
  await expect(box).toBeChecked();
  expect(page.url()).not.toContain("hideExt");

  // Le bouton compte les jeux en direct : « Voir 3 jeux », « Aucun jeu ».
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^(Voir \d+ jeux?|Aucun jeu)$/ })
    .click();
  await page.waitForURL(/hideExt=1/);
  await expect(
    page.getByRole("button", { name: "Retirer le filtre Sans extensions" }),
  ).toBeVisible();
});

test("la pastille d'un filtre actif rouvre le panneau sur sa section", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  // Seuls les filtres actifs ont une pastille : rien sans filtre.
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: /^Retirer le filtre/ }),
  ).toHaveCount(0);

  await page.goto("/?players=3");
  await page.getByRole("button", { name: "3 joueurs", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const players = dialog.locator("#filtre-players");
  // Sa section est dépliée, les autres attendent, repliées.
  await expect(players).toHaveAttribute("open", "");
  await expect(dialog.locator("#filtre-duration")).not.toHaveAttribute("open");

  // Le titre de la section dit la valeur choisie, tout de suite.
  await players.getByRole("button", { name: "4 joueurs" }).click();
  await expect(players.locator("summary")).toHaveText(/^Joueurs\s*· 4$/);

  // Une fois appliquée, la section réglée reste dépliée à la réouverture.
  await dialog
    .getByRole("button", { name: /^(Voir \d+ jeux?|Aucun jeu)$/ })
    .click();
  await page.waitForURL(/players=4/);
  await page.getByRole("button", { name: /^Filtres/ }).click();
  await expect(
    page.getByRole("dialog").locator("#filtre-players"),
  ).toHaveAttribute("open", "");
});
