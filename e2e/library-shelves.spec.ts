import { expect, test } from "@playwright/test";
import { loginAsOwner } from "./helpers";

test("du rayon à la préparation puis retour à la même recherche", async ({ page }) => {
  await loginAsOwner(page);
  await page.goto("/?q=Catan&sort=nom");
  const shelves = page.getByRole("navigation", { name: "Rayons de la ludothèque" });
  await shelves.getByRole("link", { name: /Collection/ }).click();
  await expect(page).toHaveURL(/rayon=collection/);
  const collectionUrl = page.url();
  await page.locator("a[data-cover-id]").filter({ hasText: "E2E Catan" }).first().click();
  const timing = page.getByRole("region", { name: "Temps à prévoir" });
  await expect(timing).toBeVisible();
  await timing.getByRole("checkbox").check();
  await expect(timing.getByRole("checkbox")).toBeChecked();
  await page.getByRole("link", { name: "Préparer la partie", exact: true }).click();
  await expect(page).toHaveURL(/onglet=regles/);
  await page.getByRole("link", { name: "Retour à la ludothèque" }).click();
  await expect(page).toHaveURL(collectionUrl);
  await expect(shelves.getByRole("link", { name: /Collection/ })).toHaveAttribute("aria-current", "page");
});
