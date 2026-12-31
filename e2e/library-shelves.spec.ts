import { expect, test } from "@playwright/test";
import { loginAsOwner, openLibraryControls } from "./helpers";

test("du rayon à la préparation puis retour à la même recherche", async ({ page }) => {
  await loginAsOwner(page);
  await page.goto("/?q=Catan&sort=nom");
  const shelves = page.getByRole("combobox", { name: "Étagère" });
  const selection = await openLibraryControls(page);
  await shelves.selectOption("disponibles");
  await selection.commit();
  await expect(page).toHaveURL(/rayon=disponibles/);
  const collectionQuery = Object.fromEntries(new URL(page.url()).searchParams);
  await page.locator("a[data-cover-id]").filter({ hasText: "E2E Catan" }).first().click();
  const timing = page.getByRole("region", { name: "Temps à prévoir" });
  await expect(timing).toBeVisible();
  await timing.getByRole("checkbox").check();
  await expect(timing.getByRole("checkbox")).toBeChecked();
  // Le jeu fixture partagé peut avoir reçu un guide dans les tests précédents.
  // Dans les deux états, rejoindre les autres sources depuis le vrai ticket.
  const preparation = page.getByRole("region", { name: "Préparer la partie" });
  await preparation.getByRole("link", { name: /^(Préparer la partie|Ajouter les règles|Toutes les règles)$/ }).click();
  await expect(page).toHaveURL(/onglet=regles/);
  await page.getByRole("link", { name: "Retour à la ludothèque" }).click();
  await expect(page).toHaveURL(url => url.pathname === "/" && Object.keys(collectionQuery).every(key => url.searchParams.get(key) === collectionQuery[key]));
  const restored = await openLibraryControls(page);
  await expect(shelves).toHaveValue("disponibles");
  await restored.cancel();
});
