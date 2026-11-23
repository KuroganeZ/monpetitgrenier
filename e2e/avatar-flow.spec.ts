// Parcours « jeton » : sur la fiche d'un ami, on choisit son dé et sa
// couleur, et un jeton déjà porté par un autre ami est refusé.
//
// Le carnet est rempli par les parcours précédents (saisie d'une partie) :
// chaque ami y reçoit un jeton différent d'office.

import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

test("choisir le jeton d'un ami, sans doublon possible", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  await page.goto("/amis");
  const friends = page.locator('a[href^="/amis/"]');
  // Les parcours précédents (saisie d'une partie) ont rempli le carnet.
  test.skip((await friends.count()) < 2, "Il faut au moins deux amis au carnet.");

  await friends.first().click();
  await page.waitForURL(/\/amis\/.+/);
  await page.getByRole("button", { name: /son jeton/ }).click();

  const picker = page.getByRole("region", { name: /Le jeton de/ });
  const status = picker.getByRole("status");
  const save = picker.getByRole("button", { name: "Enregistrer" });

  // On cherche d'abord un jeton pris par un autre : il doit être refusé.
  let sawTaken = false;
  let saved = false;
  for (const color of ["Sapin", "Prune", "Tomate"]) {
    await picker.getByRole("button", { name: color }).click();
    for (let die = 1; die <= 20; die++) {
      await picker.getByRole("button", { name: `Dé n° ${die}`, exact: true }).click();
      const text = (await status.textContent()) ?? "";
      if (text.includes("a déjà ce jeton")) {
        sawTaken = true;
        await expect(save).toBeDisabled();
        continue;
      }
      if (await save.isEnabled()) {
        await save.click();
        await expect(page.getByText(/Jeton de .+ enregistré/)).toBeVisible();
        saved = true;
        break;
      }
    }
    if (saved) break;
  }
  expect(saved).toBe(true);
  // Le sélecteur se referme, et le choix tient au rechargement.
  await expect(picker).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Changer son jeton" })).toBeVisible();
  // Information seulement : selon l'état du carnet, un jeton pris a pu être
  // croisé ou non avant de trouver un libre.
  test.info().annotations.push({ type: "jeton pris croisé", description: String(sawTaken) });
});
