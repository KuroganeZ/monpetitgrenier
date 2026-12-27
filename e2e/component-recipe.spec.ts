import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { loginAsOwner } from "./helpers";

const URL = "/recette-composants";
const enabled = process.env.MPG_COMPONENT_RECIPE === "1";

test("catalogue R08 : inaccessible à un invité et sauf opt-in explicite", async ({ page }) => {
  await page.goto(URL);
  await expect(page).toHaveURL(/\/login/);
  if (!enabled) {
    await loginAsOwner(page);
    await page.goto(URL);
    // Next peut émettre 200 pour une réponse streaming qui rencontre notFound().
    await expect(page.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Catalogue de composants MPG" })).toHaveCount(0);
  }
});

test.describe("catalogue R08 en instance fictive", () => {
  test.skip(!enabled, "MPG_COMPONENT_RECIPE=1 exclusivement sur la base de recette.");
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("interactions : focus, états, notes, choix et formulaires", async ({ page }) => {
    await loginAsOwner(page);
    await page.goto(URL);
    await expect(page.getByRole("heading", { name: "Catalogue de composants MPG" })).toBeVisible();

    const load = page.getByRole("button", { name: "Tester le chargement" });
    await load.click();
    await expect(load).toHaveAttribute("aria-busy", "true");
    await expect(load).toBeDisabled();
    await expect(page.getByText("Partie préparée (simulation).")).toBeVisible();
    await expect(load).toBeEnabled();

    const danger = page.getByRole("button", { name: "Supprimer l’exemple" });
    await danger.click();
    await expect(page.getByRole("dialog", { name: "Supprimer cet exemple ?" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(danger).toBeFocused();
    await danger.click();
    await page.getByRole("button", { name: "Annuler", exact: true }).click();
    await expect(danger).toBeFocused();

    const menu = page.getByRole("button", { name: "Actions sur Eclipse" });
    await menu.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menuitem", { name: "Ouvrir les règles" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await expect(page.getByRole("menu")).toBeHidden();

    const filters = page.getByRole("button", { name: "Ouvrir les filtres" });
    await filters.click();
    await page.getByRole("checkbox", { name: "Jeux à apprendre" }).check();
    await page.getByRole("button", { name: "Annuler", exact: true }).click();
    await expect(filters).toBeFocused();
    await filters.click();
    await expect(page.getByRole("checkbox", { name: "Jeux à apprendre" })).not.toBeChecked();
    await page.getByRole("checkbox", { name: "Jeux à apprendre" }).check();
    await page.getByRole("button", { name: "Appliquer" }).click();
    await expect(page.getByText("Filtre « À apprendre » actif.")).toBeVisible();
    await filters.click();
    await page.getByRole("button", { name: "Réinitialiser" }).click();
    await page.getByRole("button", { name: "Appliquer" }).click();
    await expect(page.getByText("Aucun filtre actif.")).toBeVisible();

    const search = page.getByRole("searchbox", { name: "Rechercher un jeu fictif" });
    await search.fill("Root");
    await expect(search).toBeFocused();
    await expect(page.getByText("1 résultat(s)")).toBeVisible();
    await search.fill("absent");
    await expect(search).toBeFocused();
    await expect(page.getByText("Aucun jeu trouvé.")).toBeVisible();
    await page.getByRole("combobox", { name: "Trier les exemples" }).click();
    await page.getByRole("option", { name: "Durée" }).click();
    await expect(page.getByRole("combobox", { name: "Trier les exemples" })).toContainText("Durée");
    await search.fill("");
    await expect(page.locator("main ul").filter({ hasText: "Eternal Decks" }).locator("li").first()).toContainText("Eternal Decks");

    await page.getByRole("button", { name: "Valider la saisie" }).click();
    await expect(page.getByLabel("Points (exemple)")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText("Saisis un nombre entier.")).toBeVisible();
    await page.getByLabel("Points (exemple)").fill("12");
    await page.getByRole("button", { name: "Valider la saisie" }).click();
    await expect(page.getByText("Score valide (simulation).")).toBeVisible();

    const group = page.getByRole("group", { name: "Ma note sur 10" });
    await expect(group.locator("output")).toHaveText("8,5/10");
    await group.getByRole("button", { name: "Ajouter 0,5" }).click();
    await group.getByRole("button", { name: "Ajouter 0,5" }).click();
    await expect(group.locator("output")).toHaveText("9,5/10");
    await group.getByRole("button", { name: "Ajouter 0,5" }).click();
    await expect(group.getByRole("button", { name: "Ajouter 0,5" })).toBeDisabled();
    await group.getByRole("button", { name: "Retirer 0,5" }).click();
    await expect(group.locator("output")).toHaveText("9,5/10");
    await group.getByRole("button", { name: "Effacer la note" }).click();
    await expect(group.locator("output")).toHaveText("Non noté");
    await expect(group.getByRole("button", { name: "Retirer 0,5" })).toBeDisabled();
    await group.getByRole("button", { name: "Ajouter 0,5" }).click();
    await expect(group.locator("output")).toHaveText("1/10");
    await expect(page.getByText("BGG : 8,1 / 10 (exemple)")).toBeVisible();

    const choices = page.getByRole("group", { name: "À explorer bientôt" });
    await choices.getByRole("checkbox", { name: "Apprendre" }).check();
    await expect(choices.getByRole("checkbox", { name: "Jouer" })).toBeChecked();
    await expect(choices.getByRole("checkbox", { name: "Apprendre" })).toBeChecked();
    await page.getByRole("tab", { name: "Le jeu" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "Règles" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel", { name: "Règles" })).toBeVisible();

    const region = page.locator('[data-slot="content-state"]');
    const height = (await region.boundingBox())!.height;
    const estados = page.getByRole("group", { name: "État du contenu" });
    for (const [label, expected] of [["Chargement", null], ["Vide", "Aucun résultat"], ["Erreur", "Le contenu n’a pas pu être chargé."], ["Prêt", "2–4 joueurs · 60–90 min"]] as const) {
      await estados.getByRole("button", { name: label, exact: true }).click();
      if (expected) await expect(region.getByText(expected)).toBeVisible();
      else await expect(region).toHaveAttribute("aria-busy", "true");
      expect(Math.abs((await region.boundingBox())!.height - height)).toBeLessThan(2);
    }
  });

  for (const theme of ["light", "dark", "system"] as const) {
    test(`reflow 320/390/1440 et axe AA (${theme})`, async ({ page }, testInfo) => {
      await page.context().addCookies([{ name: "mpg_theme", value: theme, domain: "localhost", path: "/" }]);
      await page.emulateMedia({ colorScheme: theme === "light" ? "light" : "dark", reducedMotion: "reduce" });
      await loginAsOwner(page);
      await page.goto(URL);
      await page.waitForLoadState("networkidle");
      const content = page.locator("main");
      for (const width of [320, 390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        // Fréquents, sans mesurer les outils compacts historiques.
        for (const name of ["Préparer la partie", "Tester le chargement", "Actions sur Eclipse", "Ajouter 0,5"]) {
          const box = await content.getByRole("button", { name, exact: true }).boundingBox();
          expect(box!.height).toBeGreaterThanOrEqual(44);
          expect(box!.width).toBeGreaterThanOrEqual(44);
        }
        await page.screenshot({ path: testInfo.outputPath(`club57-r08-${theme}-${width}.png`), fullPage: true });
      }
      const result = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual([]);
    });
  }
});
