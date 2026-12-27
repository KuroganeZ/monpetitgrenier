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

test("les modes Ce soir et Jeux oubliés redirigés comptent leur propre usage", async ({ page }) => {
  await loginAsOwner(page);
  // Le composant envoie seulement la catégorie fermée (pas la recherche
  // ni les paramètres libres), même après une redirection sur l'accueil.
  for (const [url, mode] of [["/tonight?players=4&time=60", "ce-soir"], ["/oublies", "oublies"]] as const) {
    const counted = page.waitForResponse(response => {
      if (!response.url().endsWith("/api/visite") || response.status() !== 204) return false;
      const body = response.request().postDataJSON();
      return body?.pathname === "/" && body?.libraryUsage === mode;
    });
    await page.goto(url);
    const response = await counted;
    expect(response.request().postDataJSON()).toEqual({ pathname: "/", onglet: null, libraryUsage: mode });
  }
  await page.goto("/settings#donnees");
  for (const label of ["Ce soir", "Jeux oubliés"]) {
    const card = page.locator("li").filter({ has: page.getByText(label, { exact: true }) });
    await expect(card).toContainText(/\d+ visites? · \d+ jours?/);
  }
});
