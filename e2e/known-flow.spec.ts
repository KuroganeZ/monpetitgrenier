// « Qui connaît déjà ? » : un invité dit connaître les règles d'un jeu
// proposé, l'organisateur le voit sur la carte du jeu.

import { expect, test } from "@playwright/test";
import { E2E_NIGHT_SHARECODE, E2E_OWNER } from "./global-setup";

test("un invité connaît les règles, l'hôte le voit", async ({
  page,
  browser,
}, testInfo) => {
  const guest = await (
    await browser.newContext({ baseURL: testInfo.project.use.baseURL })
  ).newPage();
  await guest.goto(`/n/${E2E_NIGHT_SHARECODE}`);

  const name = `Noé-${Date.now().toString(36).slice(-5)}`;
  await guest.getByPlaceholder("Ton prénom").fill(name);
  await guest.getByRole("button", { name: "Rejoindre la soirée" }).click();
  const yes = guest.getByRole("button", { name: "Oui", exact: true });
  await yes.click();
  await expect(yes).toHaveAttribute("aria-pressed", "true");

  const known = guest
    .getByRole("button", { name: /^je connais les règles/i })
    .first();
  await expect(known).toHaveAttribute("aria-pressed", "false");
  await known.click();
  await expect(known).toHaveAttribute("aria-pressed", "true");
  // Pour lui-même, l'invité est « toi ».
  await expect(guest.getByText(/Connu de toi/).first()).toBeVisible();

  // Toujours là après rechargement.
  await guest.reload();
  await expect(
    guest.getByRole("button", { name: /^je connais les règles/i }).first(),
  ).toHaveAttribute("aria-pressed", "true");

  // L'organisateur le voit sur la carte du jeu.
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  await page.goto("/nights");
  await page
    .getByRole("link", { name: /Soirée E2E/ })
    .first()
    .click();
  await page.waitForURL(/\/nights\/[^/]+$/);
  await expect(page.getByText(new RegExp(`Connu de .*${name}`))).toBeVisible();

  // Changer d'avis le retire.
  await guest
    .getByRole("button", { name: /^je connais les règles/i })
    .first()
    .click();
  await expect(
    guest.getByRole("button", { name: /^je connais les règles/i }).first(),
  ).toHaveAttribute("aria-pressed", "false");
  await expect(guest.getByText(/Connu de toi/)).toHaveCount(0);
});
