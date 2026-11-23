// Le mode table : plein écran, une fiche à la fois au téléphone, toutes
// visibles sur grand écran.

import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "./global-setup";
import { PLAYER_AID_ENABLED } from "../src/lib/features";

// L'aide de jeu est masquée (src/lib/features.ts) : ses parcours ne
// s'exécutent que lorsqu'elle est réactivée.
test.skip(!PLAYER_AID_ENABLED, "Aide de jeu masquée (PLAYER_AID_ENABLED = false)");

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

test("l'aide se remplit fiche par fiche", async ({ page }) => {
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

  // Fiche repliée au départ, ouverte d'un toucher.
  const win = page.getByLabel("Comment on gagne");
  await expect(win).toBeHidden();
  await page.getByRole("button", { name: /Expliquer le jeu/ }).click();
  await win.fill("Le premier à dix points");

  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.waitForURL(new RegExp(`/library/${gameId}$`));

  await page.goto(`/library/${gameId}/table`);
  await expect(page.locator("#fiche-expliquer")).toContainText(
    "Le premier à dix points",
  );
  // Le reste de l'aide n'a pas bougé.
  await expect(page.locator("#fiche-tour")).toContainText("Lancer les dés");
});

test("l'aide s'exporte en modèle à remplir, puis se réimporte", async ({
  page,
}) => {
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

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exporter un modèle" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("aide-e2e-catan.json");
  const template = JSON.parse(
    await (
      await file.createReadStream()
    )
      .toArray()
      .then((c) => Buffer.concat(c).toString("utf8")),
  );
  // Le contenu existant, et des lignes vierges là où il n'y a rien.
  expect(template.turnOrder[0].title).toBe("Lancer les dés");
  expect(template.lexicon).toEqual([{ term: "", definition: "", example: "" }]);

  // Rempli puis réimporté, il arrive dans l'éditeur sans rien enregistrer.
  template.lexicon[0] = {
    term: "Voleur",
    definition: "Bloque une case",
    example: "",
  };
  await page.locator("input[type=file][accept*=json]").setInputFiles({
    name: "aide.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(template)),
  });
  await expect(page.getByText("Aide importée")).toBeVisible();
  await page.getByRole("button", { name: /Lexique/ }).click();
  await expect(page.getByPlaceholder("Terme")).toHaveValue("Voleur");
});
