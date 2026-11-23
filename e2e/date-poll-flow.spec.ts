// Sondage de date : une soirée créée avec plusieurs dates n'a pas de date
// décidée, partout où elle s'affiche.

import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

test("une soirée à plusieurs dates reste à choisir", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  const title = `Sondage ${Date.now().toString(36).slice(-5)}`;
  await page.goto("/nights/new");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Titre *").fill(title);
  await page.getByLabel("Date et heure *").fill("2027-03-06T19:30");
  await page
    .getByRole("button", { name: "Hésiter entre plusieurs dates" })
    .click();
  await page.getByLabel("Autre date 2").fill("2027-03-13T20:00");
  await page.getByRole("button", { name: "Créer la soirée" }).click();

  await page.waitForURL(/\/nights\/[^/]+$/);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText("à choisir").first()).toBeVisible();
  const nightUrl = page.url();

  // L'édition retrouve les deux dates, sans les décaler.
  await page.goto(`${nightUrl}/edit`);
  await expect(page.getByLabel("Date et heure *")).toHaveValue(
    "2027-03-06T19:30",
  );
  await expect(page.getByLabel("Autre date 2")).toHaveValue("2027-03-13T20:00");

  // En retirer une revient à une soirée classique : la date est décidée.
  await page.getByRole("button", { name: "Retirer la date 2" }).click();
  await page
    .getByRole("button", { name: "Enregistrer les modifications" })
    .click();
  await page.waitForURL(/\/nights\/[^/]+$/);
  await expect(page.getByText("à choisir")).toHaveCount(0);
});

test("un invité répond à chaque date", async ({ page, browser }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  const title = `Réponses ${Date.now().toString(36).slice(-5)}`;
  await page.goto("/nights/new");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Titre *").fill(title);
  await page.getByLabel("Date et heure *").fill("2027-04-03T19:30");
  await page
    .getByRole("button", { name: "Hésiter entre plusieurs dates" })
    .click();
  await page.getByLabel("Autre date 2").fill("2027-04-10T20:00");
  await page.getByRole("button", { name: "Créer la soirée" }).click();
  await page.waitForURL(/\/nights\/[^/]+$/);
  const invite = await page
    .getByText(/^\/n\//)
    .first()
    .innerText();

  const guest = await (
    await browser.newContext({ baseURL: new URL(page.url()).origin })
  ).newPage();
  await guest.goto(invite.trim());
  await guest.getByPlaceholder("Ton prénom").fill("Camille");
  await guest.getByRole("button", { name: "Rejoindre la soirée" }).click();

  // Tant qu'aucune date n'a de réponse, le reste de la page attend.
  const first = guest.getByRole("group", { name: /3 avril/ });
  await expect(first).toBeVisible();
  await expect(guest.getByText(/Invités \(/)).toHaveCount(0);

  await first.getByRole("button", { name: "Oui" }).click();
  await expect(guest.getByText(/Invités \(/)).toBeVisible();
  await guest
    .getByRole("group", { name: /10 avril/ })
    .getByRole("button", { name: "Si besoin" })
    .click();
  await expect(guest.getByText("0 oui · 1 si besoin")).toBeVisible();

  // Après rechargement, les réponses sont toujours là.
  await guest.reload();
  await expect(
    guest
      .getByRole("group", { name: /3 avril/ })
      .getByRole("button", { name: "Oui" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(guest.getByRole("link", { name: /calendrier/ })).toHaveCount(0);

  // L'organisateur voit qui peut venir, et fixe la date.
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("Choisir la date")).toBeVisible();
  await expect(page.getByText("En tête")).toHaveCount(1);
  await page
    .getByRole("button", { name: /Fixer cette date : .*3 avril/ })
    .click();
  await page.getByRole("button", { name: "Oui, fixer" }).click();
  await expect(page.getByText("Choisir la date")).toHaveCount(0);
  await expect(page.getByText("à choisir")).toHaveCount(0);

  // Pour l'invité, sa réponse à cette date est devenue sa présence.
  await guest.reload();
  await expect(
    guest.getByText("Tu viens à cette soirée ?").first(),
  ).toBeVisible();
  await expect(guest.getByRole("button", { name: "Oui" })).toHaveClass(
    /bg-sapin-600/,
  );
  await expect(guest.getByRole("link", { name: /calendrier/ })).toBeVisible();
});
