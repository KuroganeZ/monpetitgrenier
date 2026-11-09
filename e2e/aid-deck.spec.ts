// Le mode table : plein écran, une fiche à la fois au téléphone, toutes
// visibles sur grand écran.

import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";

test("le mode table présente l'aide en fiches", async ({ page }) => {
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
  await page.goto(`/library/${gameId}/table`);
  await page.waitForLoadState("networkidle");

  const score = page.locator("#fiche-score");
  const tour = page.locator("#fiche-tour");
  await expect(page.getByRole("heading", { name: "E2E Catan" })).toBeVisible();
  await expect(page.getByText("Le voleur bouge sur un 7")).toBeVisible();
  await expect(score).not.toBeInViewport();

  // Une pastille amène à sa fiche, et devient la pastille active.
  const pill = page
    .getByRole("navigation", { name: "Fiches" })
    .getByRole("button", {
      name: "Score",
    });
  await pill.click();
  await expect(score).toBeInViewport({ ratio: 0.9 });
  await expect(pill).toHaveAttribute("aria-current", "true");
  await expect(tour).not.toBeInViewport();

  // Sur grand écran, tout est visible d'un coup, sans pastilles.
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(tour).toBeInViewport();
  await expect(score).toBeInViewport();
  await expect(page.getByRole("navigation", { name: "Fiches" })).toBeHidden();
});
