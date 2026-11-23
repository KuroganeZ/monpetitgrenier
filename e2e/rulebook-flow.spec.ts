// Livrets de règles : envoi, ouverture par le propriétaire et par les
// invités de la soirée, refus d'un faux PDF, retrait.

import { expect, test } from "@playwright/test";
import { E2E_NIGHT_SHARECODE, E2E_OWNER } from "./global-setup";
import { PLAYER_AID_ENABLED } from "../src/lib/features";

test("un livret PDF s'envoie, s'ouvre et se retire", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  await page.goto("/parties/nouvelle");
  const href = await page
    .getByRole("link", { name: /E2E Catan/ })
    .first()
    .getAttribute("href");
  const gameId = new URL(href ?? "", page.url()).searchParams.get("jeu");
  await page.goto(`/library/${gameId}/aid/edit`);
  await page.waitForLoadState("networkidle");

  const input = page.getByLabel("Choisir un livret PDF");

  // Un faux PDF est refusé, quelle que soit son extension.
  await input.setInputFiles({
    name: "faux.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("<html>pas un pdf</html>"),
  });
  await expect(page.getByText("Ce fichier n'est pas un PDF.")).toBeVisible();

  await input.setInputFiles({
    name: "Regles_Catan.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n% livret de test\n"),
  });
  const link = page.getByRole("link", { name: "Regles Catan" });
  await expect(link).toBeVisible();
  const path = await link.getAttribute("href");
  const bookId = path?.split("/").pop();

  // Le propriétaire l'ouvre ; un visiteur sans compte, non.
  const owner = await page.request.get(path ?? "");
  expect(owner.headers()["content-type"]).toBe("application/pdf");
  expect((await owner.body()).toString()).toContain("%PDF-");
  const stranger = await page
    .context()
    .browser()!
    .newContext({
      baseURL: new URL(page.url()).origin,
    });
  const anonymous = await stranger.request.get(path ?? "", {
    maxRedirects: 0,
  });
  expect(anonymous.status()).toBe(307);

  // Les invités d'une soirée qui propose ce jeu y ont accès, par leur lien.
  const guest = await stranger.request.get(
    `/n/${E2E_NIGHT_SHARECODE}/livrets/${bookId}`,
  );
  expect(guest.status()).toBe(200);
  const wrongNight = await stranger.request.get(`/n/inconnu/livrets/${bookId}`);
  expect(wrongNight.status()).toBe(404);
  await stranger.close();

  // Renvoi d'une fiche de l'aide vers une page du livret : seulement
  // quand l'aide de jeu est active (src/lib/features.ts).
  if (PLAYER_AID_ENABLED) {
    // Une fiche renvoie à une page du livret…
    await page.getByRole("button", { name: /Tour de jeu/ }).click();
    await page
      .getByRole("spinbutton", { name: "Page du livret" })
      .first()
      .waitFor();
    await page.locator("[id='page-fiche-tour']").fill("6");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await page.waitForURL(new RegExp(`/library/${gameId}$`));

    await page.goto(`/library/${gameId}/table`);
    await page.waitForLoadState("networkidle");
    const pageLink = page.getByRole("link", { name: "Livret, page 6" });
    await page
      .getByRole("navigation", { name: "Fiches" })
      .getByRole("button", { name: "Tour" })
      .click();
    await expect(pageLink).toHaveAttribute("href", `${path}#page=6`);

    // … qui s'ouvre à côté des fiches sur grand écran.
    await page.setViewportSize({ width: 1440, height: 900 });
    await pageLink.click();
    await expect(page.locator("iframe")).toHaveAttribute("src", `${path}#page=6`);
    await page.getByRole("button", { name: "Fermer le livret" }).click();
    await expect(page.locator("iframe")).toHaveCount(0);
  }

  await page.setViewportSize({ width: 412, height: 839 });
  await page.goto(`/library/${gameId}/aid/edit`);
  await page.waitForLoadState("networkidle");

  // Retrait en deux touchers.
  await page.getByRole("button", { name: "Retirer Regles Catan" }).click();
  await page
    .getByRole("button", { name: "Confirmer le retrait de Regles Catan" })
    .click();
  await expect(link).toHaveCount(0);
});
