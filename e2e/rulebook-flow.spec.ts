// Livrets de règles : envoi, ouverture par le propriétaire et par les
// invités de la soirée, refus d'un faux PDF, retrait.

import { expect, test } from "@playwright/test";
import { E2E_NIGHT_SHARECODE, E2E_OWNER } from "./global-setup";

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
  await page.goto(`/library/${gameId}/livrets`);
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

  await page.setViewportSize({ width: 412, height: 839 });
  await page.goto(`/library/${gameId}/livrets`);
  await page.waitForLoadState("networkidle");

  // Retrait en deux touchers.
  await page.getByRole("button", { name: "Retirer Regles Catan" }).click();
  await page
    .getByRole("button", { name: "Confirmer le retrait de Regles Catan" })
    .click();
  await expect(link).toHaveCount(0);
});
