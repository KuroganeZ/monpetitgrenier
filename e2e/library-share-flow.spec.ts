// Ludothèque partagée : le propriétaire crée le lien dans les Paramètres,
// un ami sans compte ouvre la collection et la fiche d'un jeu, puis le
// propriétaire coupe le partage et le lien ne mène plus nulle part.

import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

test("partager sa ludothèque en lecture seule, puis couper le lien", async ({
  page,
  browser,
}, testInfo) => {
  page.on("dialog", (d) => d.accept());
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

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
  const path = new URL(url).pathname;

  // Un ami, sans session.
  const friend = await (
    await browser.newContext({ baseURL: testInfo.project.use.baseURL })
  ).newPage();
  await friend.goto(path);
  await expect(friend.getByRole("heading", { level: 1 })).toContainText("La ludothèque de");
  // Lecture seule : aucune action du propriétaire.
  await expect(friend.getByRole("button", { name: "Sélectionner" })).toHaveCount(0);

  await friend.getByRole("link", { name: /E2E Catan/ }).first().click();
  await expect(friend.getByRole("heading", { name: "E2E Catan" })).toBeVisible();
  await expect(friend.getByText("Toute la ludothèque")).toBeVisible();

  // Couper le partage : le lien ne mène plus nulle part.
  await page.getByRole("button", { name: "Couper le partage" }).click();
  await expect(page.getByRole("button", { name: "Créer le lien de partage" })).toBeVisible();
  await friend.goto(path);
  await expect(friend.getByRole("heading", { name: "Ludothèque introuvable" })).toBeVisible();
});
