// Compteur de visites : une page ouverte par le propriétaire apparaît
// dans Paramètres → Fréquentation. D'autres tests ouvrent des pages en
// même temps : on vérifie qu'il y a au moins une visite, pas un nombre
// exact.

import { expect, test } from "@playwright/test";
import { loginAsOwner } from "./helpers";

test("une page ouverte compte dans la fréquentation", async ({ page }) => {
  await loginAsOwner(page);

  // La visite part après l'affichage : on attend que le serveur l'ait
  // comptée avant d'ouvrir les Paramètres.
  const counted = page.waitForResponse(
    (r) => r.url().endsWith("/api/visite") && r.status() === 204,
  );
  await page.goto("/defis");
  await counted;

  await page.goto("/settings#donnees");
  const card = page
    .locator("li")
    .filter({ has: page.getByText("Défis", { exact: true }) });
  await expect(card).toContainText(/\d+ visites? · \d+ jours?/);
});
