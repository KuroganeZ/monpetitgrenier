// Parcours invité : ouvrir le lien → rejoindre (prénom) → RSVP oui →
// voter pour un jeu → changer d'avis. Le cœur du produit côté invité.

import { expect, test } from "@playwright/test";
import { E2E_NIGHT_SHARECODE } from "./global-setup";

test("un invité rejoint, répond présent, vote et change d'avis", async ({
  page,
}) => {
  await page.goto(`/n/${E2E_NIGHT_SHARECODE}`);

  // Join : prénom unique par run pour ne pas collisionner entre exécutions.
  const guestName = `Léa-${Date.now().toString(36).slice(-5)}`;
  await page.getByPlaceholder("Ton prénom").fill(guestName);
  await page.getByRole("button", { name: "Rejoindre la soirée" }).click();

  // La page soirée s'affiche avec le prénom de l'invité.
  await expect(page.getByText(guestName).first()).toBeVisible();

  // RSVP oui. Les jeux proposés n'apparaissent qu'une fois la réponse
  // enregistrée et la page réaffichée.
  const yes = page.getByRole("button", { name: "Oui", exact: true });
  await yes.click();
  await expect(yes).toHaveAttribute("aria-pressed", "true");

  // Nom ANCRÉ en début de chaîne : la carte entière du jeu porte aussi
  // role="button", et son nom accessible contient le texte de ses enfants
  // (« E2E Catan … Voter pour ce jeu 0 »). Sans le ^, on cliquait la carte,
  // ce qui ouvre la fiche au lieu de voter.
  const voteButton = page.getByRole("button", { name: /^voter pour ce jeu/i }).first();
  await expect(voteButton).toBeEnabled();
  await voteButton.click();

  // Le vote est pris en compte (bouton pressé).
  await expect(
    page.getByRole("button", { name: /^(voté|voter pour ce jeu)/i }).first(),
  ).toHaveAttribute("aria-pressed", "true");

  // Changer d'avis, deux fois de suite, SANS recharger.
  //
  // Garde-fou d'un vrai bug de production : sous Next 16.2.6, le routeur
  // laissait la page figée après une action serveur — boutons grisés,
  // ancienne réponse affichée, jusqu'à ce que l'invité recharge. Ça
  // arrivait sur 6 à 11 changements sur 12 dans le build de production, et
  // jamais en dev, d'où l'importance de tester le build. Corrigé en passant
  // à Next 16.3.5. Chaque clic doit rendre la main ET afficher le choix.
  for (const label of ["Peut-être", "Oui"]) {
    const button = page.getByRole("button", { name: label, exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(button).toBeEnabled();
  }
});
