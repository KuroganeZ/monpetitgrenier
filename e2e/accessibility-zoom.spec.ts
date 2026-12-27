// R04 — Garde-fou du zoom, de la lecture refluée et des menus clavier.
// Aucun geste synthétique ne constitue un essai du pincement sur un vrai
// iPhone : ces tests contrôlent les causes du blocage et le reflow. La
// recette du geste WebKit sur appareil réel reste une vérification manuelle.
import { expect, test, type Page } from "@playwright/test";
import { E2E_NIGHT_SHARECODE } from "./global-setup";
import { loginAsOwner, seededIds } from "./helpers";

async function checkZoomPrerequisites(page: Page) {
  const viewport = await page.locator('meta[name="viewport"]').getAttribute("content");
  expect(viewport).toContain("width=device-width");
  expect(viewport).toContain("viewport-fit=cover");
  expect(viewport).not.toMatch(/(?:user-scalable\s*=\s*(?:no|0)|maximum-scale)/i);

  // Le projet applique les styles tactiles pour pointer: coarse. En plus
  // du CSS calculé, on vérifie que l'ancien listener iOS ne neutralise
  // plus les événements WebKit, même après hydratation.
  const zoom = await page.evaluate(() => {
    const permitted = (element: HTMLElement) => {
      const touchAction = getComputedStyle(element).touchAction;
      return touchAction === "auto" || touchAction === "manipulation" || touchAction.includes("pinch-zoom");
    };
    return {
      coarse: matchMedia("(pointer: coarse)").matches,
      root: permitted(document.documentElement),
      body: permitted(document.body),
      gestures: ["gesturestart", "gesturechange"].every((type) =>
        document.body.dispatchEvent(new Event(type, { bubbles: true, cancelable: true })),
      ),
    };
  });
  expect(zoom).toEqual({ coarse: true, root: true, body: true, gestures: true });
}

async function expectNoPageOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
}

for (const theme of ["light", "dark"] as const) {
  test(`zoom autorisé et reflow 320/390 px (${theme})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.context().addCookies([{ name: "mpg_theme", value: theme, domain: "localhost", path: "/" }]);
    const { gameId } = await seededIds();
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`/n/${E2E_NIGHT_SHARECODE}`);
    await page.waitForLoadState("networkidle");
    await checkZoomPrerequisites(page);
    await expectNoPageOverflow(page);
    await loginAsOwner(page);
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 640 });
      for (const route of ["/", `/library/${gameId}`]) {
        await page.goto(route);
        await page.waitForLoadState("networkidle");
        await checkZoomPrerequisites(page);
        await expectNoPageOverflow(page);
        // Le dock masque les actions au bas de l'écran s'il ne réserve
        // pas d'espace. Ici on vérifie les marges, indépendamment de la
        // direction artistique / structure des liens qui peut évoluer.
        const main = page.locator("main#contenu");
        await expect(main).toBeVisible();
        const dock = page.locator(".mpg-dock");
        if (await dock.isVisible()) {
          const reserved = Number.parseFloat(await main.evaluate((element) => getComputedStyle(element).paddingBottom));
          expect(reserved).toBeGreaterThanOrEqual((await dock.boundingBox())!.height);
        }
      }
    }
  });
}

test("la modale depuis le menu ⋯ rend le focus, sans fermer deux niveaux", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { gameId, nightId } = await seededIds();
  await loginAsOwner(page);
  for (const scenario of [
    { route: `/library/${gameId}`, menuName: "Plus d'actions", triggerName: "Supprimer", dialogName: "Supprimer ce jeu ?" },
    { route: `/nights/${nightId}`, menuName: "Plus d'actions sur la soirée", triggerName: "Supprimer la soirée", dialogName: "Supprimer cette soirée ?" },
  ]) {
    await page.goto(scenario.route);
    await page.waitForLoadState("networkidle");
    const menuButton = page.getByLabel(scenario.menuName, { exact: true });
    await menuButton.focus();
    await page.keyboard.press("Enter");
    const menu = page.locator("details", { has: menuButton });
    await expect(menu).toHaveAttribute("open", "");
    const trigger = menu.getByRole("button", { name: scenario.triggerName, exact: true });
    const modal = page.getByRole("dialog", { name: scenario.dialogName });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(modal).toBeVisible();
    const cancel = modal.getByRole("button", { name: "Annuler" });
    await expect(cancel).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(modal).toBeHidden();
    await expect(menu).toHaveAttribute("open", "");
    await expect(trigger).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(cancel).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(modal).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(menu).toHaveAttribute("open", "");
    await page.keyboard.press("Escape");
    await expect(menu).not.toHaveAttribute("open", "");
    await expect(menuButton).toBeFocused();
    const target = await menuButton.boundingBox();
    expect(target?.height).toBeGreaterThanOrEqual(44);
    expect(target?.width).toBeGreaterThanOrEqual(44);
  }
});
