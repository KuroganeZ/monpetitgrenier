// Ludothèque partagée : le propriétaire crée le lien dans les Paramètres,
// un ami sans compte ouvre la collection et la fiche d'un jeu, puis le
// propriétaire coupe le partage et le lien ne mène plus nulle part.

import path from "node:path";
import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

test("partager sa ludothèque en lecture seule, puis couper le lien", async ({
  page,
  browser,
}, testInfo) => {
  // Import d'un guide en plus du partage : plus long que les 60 s par défaut.
  test.setTimeout(120_000);
  page.on("dialog", (d) => d.accept());
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  // Un guide des règles sur E2E Catan, pour le consulter côté ami.
  await page.goto("/parties/nouvelle");
  const href = await page.getByRole("link", { name: /E2E Catan/ }).first().getAttribute("href");
  const gameId = new URL(href ?? "", page.url()).searchParams.get("jeu")!;
  await page.goto(`/library/${gameId}/guide/importer`);
  // Le fichier n'est lu qu'une fois la page interactive : on le redonne
  // tant que l'aperçu « Guide valide » n'est pas apparu.
  await expect(async () => {
    await page
      .getByLabel("Fichier du guide (JSON)")
      .setInputFiles(path.resolve("e2e/fixtures/guide-exemple.json"));
    await expect(page.getByText("Guide valide : Jeu d'exemple")).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  await page.getByRole("button", { name: /Enregistrer le guide|Remplacer le guide actuel/ }).click();
  await page.waitForURL(`**/library/${gameId}/guide`);

  await page.goto("/settings#partage");
  const create = page.getByRole("button", { name: "Créer le lien de partage" });
  const cut = page.getByRole("button", { name: "Couper le partage" });
  // Un run précédent a pu laisser un lien ouvert : on le coupe d'abord,
  // pour ne pas lire l'ancienne adresse pendant qu'elle change. On attend
  // que l'un des deux boutons soit affiché : isVisible() seul n'attend
  // pas, et sur une CI lente la carte n'était pas encore là.
  await expect(create.or(cut)).toBeVisible();
  if (await cut.isVisible()) await cut.click();
  await create.click();
  const shown = page.getByTestId("library-share-url");
  await expect(shown).toContainText("/l/");
  const url = (await shown.textContent())!.trim();
  const sharePath = new URL(url).pathname;

  // Un ami, sans session.
  const friend = await (
    await browser.newContext({ baseURL: testInfo.project.use.baseURL })
  ).newPage();
  await friend.goto(sharePath);
  await expect(friend.getByRole("heading", { level: 1 })).toContainText("La ludothèque de");
  // Lecture seule : aucune action du propriétaire.
  await expect(friend.getByRole("button", { name: "Sélectionner" })).toHaveCount(0);

  await friend.getByRole("link", { name: /E2E Catan/ }).first().click();
  await expect(friend.getByRole("heading", { name: "E2E Catan" })).toBeVisible();
  await expect(friend.getByText("Toute la ludothèque")).toBeVisible();

  // Le guide des règles du jeu, en lecture, sans Griotte (réservée au
  // propriétaire).
  await friend.goto(`${sharePath}/jeux/${gameId}?onglet=regles`);
  await friend.getByRole("link", { name: "Consulter une règle" }).click();
  await expect(friend.getByRole("heading", { name: "Les thèmes" })).toBeVisible();
  await friend.getByRole("link", { name: /Actions/ }).first().click();
  await friend.getByRole("link", { name: /Récolter/ }).click();
  await expect(friend.getByRole("heading", { level: 1, name: "Récolter" })).toBeVisible();
  await expect(friend.getByRole("link", { name: "Remplacer le guide" })).toHaveCount(0);
  const guidePath = new URL(friend.url()).pathname;

  // Couper le partage : le lien ne mène plus nulle part.
  await page.getByRole("button", { name: "Couper le partage" }).click();
  await expect(page.getByRole("button", { name: "Créer le lien de partage" })).toBeVisible();
  await friend.goto(sharePath);
  await expect(friend.getByRole("heading", { name: "Ludothèque introuvable" })).toBeVisible();
  // Le guide aussi.
  await friend.goto(guidePath);
  await expect(friend.getByRole("heading", { name: "Ludothèque introuvable" })).toBeVisible();
});
