// « Je m'en suis séparé » : le jeu quitte la ludothèque, attend dans
// Mes listes → Partis, puis revient.

import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

test("un jeu parti quitte la ludothèque, puis revient", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  const name = `Parti ${Date.now().toString(36).slice(-5)}`;
  await page.goto("/library/new/manual");
  await page.getByLabel(/nom/i).first().fill(name);
  await page
    .getByRole("button", { name: "Ranger dans le grenier" })
    .first()
    .click();
  const link = page.getByRole("link", { name });
  await expect(link).toBeVisible({ timeout: 15_000 });
  await link.click();
  await page.waitForURL(/\/library\/[^/?]+/);
  await page.waitForLoadState("networkidle");

  await page.getByLabel("Plus d'actions").click();
  await page.getByRole("button", { name: "Je m'en suis séparé" }).click();
  await page.getByRole("button", { name: "Oui, il part" }).click();

  await page.waitForURL(/liste=partis/);
  const row = page
    .getByRole("main")
    .getByRole("listitem")
    .filter({ hasText: name });
  await expect(row).toBeVisible();

  const covers = page.locator("[data-selection-root] [data-cover-id]");
  await page.goto(`/?q=${encodeURIComponent(name)}`);
  await expect(covers).toHaveCount(0);

  await page.goto("/listes?liste=partis");
  await row.getByRole("button", { name: /Il est revenu/ }).click();
  await expect(row).toHaveCount(0);

  await page.goto(`/?q=${encodeURIComponent(name)}`);
  await expect(covers).toHaveCount(1);
});
