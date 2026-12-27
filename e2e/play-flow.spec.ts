// Parcours partie : « c'est déjà fini » → deux joueurs, deux scores →
// enregistrée → les deux apparaissent dans le carnet d'amis.
//
// C'est la chaîne la plus longue de l'app (formulaire client → action →
// rattachement au carnet → transaction partie + scores → deux écrans de
// lecture), et celle que le bouton central de la barre du bas met sous le
// pouce. Si elle casse, l'app perd sa raison d'être ouverte à table.

import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

test("l'owner saisit une partie et retrouve les joueurs dans le carnet", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  // Prénoms uniques par run : la base E2E locale peut être réutilisée, et
  // le carnet fusionne les prénoms identiques.
  const run = Date.now().toString(36).slice(-5);
  const winner = `Ana${run}`;
  const loser = `Bob${run}`;

  // La porte « C'est déjà fini » : sans elle, un jeu mène au compteur en direct.
  await page.goto("/parties/nouvelle?mode=fini");
  await page.getByRole("link", { name: /E2E Catan/ }).first().click();
  await expect(page.getByRole("heading", { name: "E2E Catan" })).toBeVisible();

  // Sur une base déjà utilisée, les joueurs de la dernière fois sont
  // pré-remplis, parfois nombreux et sans score (d'autres tests jouent
  // aussi à E2E Catan). On ne garde que la première ligne, qu'on écrase,
  // puis on en ajoute une : la partie a exactement nos deux joueurs.
  const names = page.getByLabel("Prénom du joueur");
  const removeLine = page.getByRole("button", { name: /^Retirer (?!un point)/ });
  while ((await names.count()) > 1) {
    await removeLine.last().click();
  }
  await names.first().fill(winner);
  await page.getByLabel(`Score de ${winner}`).fill("12");

  await page.getByRole("button", { name: "Ajouter un joueur" }).click();
  await names.last().fill(loser);
  await page.getByLabel(`Score de ${loser}`).fill("8");

  await page.getByRole("button", { name: "Enregistrer la partie" }).click();

  // Deux scores : le podium d'abord, le vainqueur sur la première marche.
  const podium = page.getByRole("dialog", { name: /Résultat de la partie/ });
  await expect(podium).toBeVisible();
  // Le résultat exact n’attend plus une suite de compteurs/animations.
  expect(await podium.getByText("12 pts", { exact: true }).isVisible()).toBe(true);
  expect(await podium.getByText("8 pts", { exact: true }).isVisible()).toBe(true);
  await expect(podium.getByText(winner).first()).toBeVisible();
  await podium.getByRole("button", { name: "Voir le carnet" }).click();

  // Puis le carnet : les parties du jeu.
  await page.waitForURL(/\/library\/.+onglet=parties/, { timeout: 15_000 });
  const gamePage = page.url();

  // La revanche repart du même jeu, avec les mêmes joueurs.
  await page.getByRole("link", { name: "Revanche" }).click();
  await page.waitForURL(/\/parties\/en-cours\?jeu=/);
  const rematch = page.getByLabel("Prénom du joueur");
  // Sur une base réutilisée, d'anciens joueurs peuvent s'y ajouter.
  await expect(rematch.first()).toBeVisible();
  const players = await rematch.evaluateAll((inputs) =>
    inputs.map((i) => (i as HTMLInputElement).value),
  );
  expect(players).toEqual(expect.arrayContaining([winner, loser]));
  await page.goto(gamePage);

  // Les deux joueurs sont dans le carnet, le gagnant avec sa victoire.
  await page.goto("/amis");
  const winnerRow = page.getByRole("link", { name: new RegExp(winner) });
  await expect(winnerRow).toContainText("1 partie · 1 victoire");
  await expect(page.getByRole("link", { name: new RegExp(loser) })).toContainText(
    "1 partie",
  );

  // Et sa fiche montre la partie gagnée.
  await winnerRow.click();
  await expect(page.getByRole("heading", { name: winner })).toBeVisible();
  await expect(page.getByLabel("Victoire")).toBeVisible();
});
