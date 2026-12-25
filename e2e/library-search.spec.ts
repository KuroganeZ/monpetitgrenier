import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

for (const viewport of [
  { width: 360, height: 800 },
  { width: 1280, height: 900 },
]) {
  test(`recherche sans retour arrière pendant la frappe (${viewport.width}px)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/login");
    await page.getByLabel("Email").fill(E2E_OWNER.email);
    await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));
    await page.goto("/?q=E2E&players=3");

    const field = page.getByRole("searchbox", { name: "Chercher dans ta ludothèque" });
    await expect(field).toHaveValue("E2E");

    // On retarde une réponse RSC qui a déjà été calculée : elle ne doit
    // pas remplacer le texte tapé pendant cette navigation.
    const intermediate = "E2E Ca";
    let ready!: () => void;
    let release!: () => void;
    const responseReady = new Promise<void>((resolve) => { ready = resolve; });
    const resumeResponse = new Promise<void>((resolve) => { release = resolve; });
    const match = (url: URL) => url.pathname === "/" && url.searchParams.get("q") === intermediate;
    await page.route(match, async (route) => {
      const response = await route.fetch();
      ready();
      await resumeResponse;
      await route.fulfill({ response });
    });
    try {
      await field.fill(intermediate);
      await responseReady;
      await field.press("End");
      await field.pressSequentially("tan");
      release();
      await expect(page).toHaveURL((u) => u.searchParams.get("q") === "E2E Catan" && u.searchParams.get("players") === "3");
      await expect(field).toHaveValue("E2E Catan");
      await expect(field).toBeFocused();
      await expect(page.getByRole("link", { name: "E2E Catan", exact: true })).toBeVisible();
    } finally {
      release();
      await page.unroute(match);
    }

    // Une navigation explicite reste autoritaire sur le champ. La
    // recherche fait replace, le rayon fait push : Back doit retrouver
    // la recherche précédente, Forward la nouvelle.
    await page.getByRole("navigation", { name: "Rayons de la ludothèque" })
      .getByRole("link", { name: /^Collection/ }).click();
    await expect(page).toHaveURL((u) => u.searchParams.get("rayon") === "collection");
    await field.fill("Aucun jeu e2e recherche");
    await expect(page).toHaveURL((u) => u.searchParams.get("q") === "Aucun jeu e2e recherche");
    await page.goBack();
    await expect(field).toHaveValue("E2E Catan");
    await page.goForward();
    await expect(field).toHaveValue("Aucun jeu e2e recherche");

    await field.fill("");
    await expect(page).toHaveURL((u) => !u.searchParams.has("q") && u.searchParams.get("players") === "3");
    await expect(field).toHaveValue("");
  });
}
