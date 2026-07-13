// Parcours invité : ouvrir le lien → rejoindre (prénom) → RSVP oui →
// voter pour un jeu. Le cœur du produit côté invité.

import { expect, test } from "@playwright/test";
import { E2E_NIGHT_SHARECODE } from "./global-setup";

test("un invité rejoint, répond présent et vote", async ({ page }) => {
  await page.goto(`/n/${E2E_NIGHT_SHARECODE}`);

  // Join : prénom unique par run pour ne pas collisionner entre exécutions.
  const guestName = `Léa-${Date.now().toString(36).slice(-5)}`;
  await page.getByPlaceholder("Ton prénom").fill(guestName);
  await page.getByRole("button", { name: "Rejoindre la soirée" }).click();

  // La page soirée s'affiche avec le prénom de l'invité.
  await expect(page.getByText(guestName).first()).toBeVisible();

  // RSVP oui.
  await page.getByRole("button", { name: /oui/i }).first().click();
  await expect(page.getByRole("button", { name: /oui/i }).first()).toBeVisible();

  // Vote pour le jeu proposé (bouton activé une fois le RSVP posé).
  const voteButton = page.getByRole("button", { name: /voter pour ce jeu/i }).first();
  await expect(voteButton).toBeEnabled();
  await voteButton.click();

  // Le vote est pris en compte (bouton pressé).
  await expect(
    page.getByRole("button", { name: /voté|voter pour ce jeu/i }).first(),
  ).toHaveAttribute("aria-pressed", "true");
});
