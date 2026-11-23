// Sections repliables de la ludothèque : toucher un intertitre replie sa
// section, le navigateur s'en souvient, « Tout replier / Tout déplier »
// agit sur toutes, et la sélection multiple ignore les sections repliées.

import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

test("replier une section, s'en souvenir, et ne sélectionner que ce qu'on voit", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  // Deux jeux neufs aux initiales différentes : en tri A→Z, deux sections
  // (K et W), et la recherche n'affiche qu'eux.
  const tag = `pli ${Date.now().toString(36).slice(-5)}`;
  for (const letter of ["K", "W"]) {
    await page.goto("/library/new/manual");
    await page.getByLabel(/nom/i).first().fill(`${letter} ${tag}`);
    await page
      .getByRole("button", { name: "Ranger dans le grenier" })
      .first()
      .click();
    // Rangé : retour sur la recherche, avec le message « X est rangé »
    // (depuis la PR 34, on ne part plus sur la fiche).
    await expect(
      page.getByRole("link", { name: `${letter} ${tag}` }),
    ).toBeVisible({ timeout: 15_000 });
  }

  await page.goto(`/?q=${encodeURIComponent(tag)}&sort=nom`);
  const covers = page.locator("[data-selection-root] [data-cover-id]");
  await expect(covers).toHaveCount(2);

  // Toucher l'intertitre « K » replie sa section.
  const headerK = page.getByRole("button", { name: /^K\s*1$/ });
  await headerK.click();
  await expect(headerK).toHaveAttribute("aria-expanded", "false");
  await expect(covers).toHaveCount(1);

  // Le navigateur s'en souvient.
  await page.reload();
  await expect(covers).toHaveCount(1);

  // La sélection n'agit que sur ce qu'on voit.
  await page.getByRole("button", { name: "Sélectionner" }).click();
  await expect(page.getByRole("button", { name: "Tout (1)" })).toBeVisible();
  await page.getByRole("button", { name: "Terminé" }).click();

  // Tout replier, puis tout déplier.
  await page.getByRole("button", { name: "Tout replier" }).click();
  await expect(covers).toHaveCount(0);
  await page.getByRole("button", { name: "Tout déplier" }).click();
  await expect(covers).toHaveCount(2);

  // Ménage : les deux jeux supprimés d'un coup.
  await page.getByRole("button", { name: "Sélectionner" }).click();
  await page.getByRole("button", { name: "Tout (2)" }).click();
  await page
    .getByRole("toolbar")
    .getByRole("button", { name: "Supprimer" })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Supprimer" })
    .click();
  await expect(covers).toHaveCount(0);
});
