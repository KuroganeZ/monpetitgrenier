import { expect, test } from "@playwright/test";
import { loginAsOwner } from "./helpers";

const tokenNames = ["press", "menu", "panel", "confirm"] as const;

// Le minificateur CSS peut écrire 100ms comme .1s, ou 0ms comme 0s.
// Tester la durée, pas son orthographe ; une valeur vide ou invalide doit échouer.
function milliseconds(cssTime: string): number {
  const match = /^(\d+(?:\.\d+)?|\.\d+)(ms|s)$/.exec(cssTime.trim());
  if (!match) throw new Error(`Durée CSS inattendue : ${JSON.stringify(cssTime)}`);
  return Number(match[1]) * (match[2] === "s" ? 1000 : 1);
}
for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`Club 57 : durées et panneau de filtres (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width: 390, height: 900 });
    await loginAsOwner(page);
    await page.goto("/?q=E2E");
    const search = page.getByRole("searchbox", { name: "Chercher dans ta ludothèque" });
    await expect(search).toHaveValue("E2E");
    const durations = await page.evaluate((names) => names.map(name =>
      getComputedStyle(document.documentElement).getPropertyValue(`--motion-${name}`).trim()
    ), tokenNames);
    expect(durations.map(milliseconds)).toEqual(reducedMotion === "reduce" ? [0, 0, 0, 0] : [100, 170, 220, 300]);
    // Le contenu serveur ne doit pas disparaître dans un fondu global au
    // chargement ou au retour à la ludothèque.
    const main = page.locator("#contenu > :first-child");
    await expect(main).not.toHaveCSS("animation-name", "mpg-page-enter");
    const filter = page.getByRole("button", { name: /^Filtres/ });
    await filter.click();
    const dialog = page.getByRole("dialog", { name: "Filtres" });
    await expect(dialog).toBeVisible();
    if (reducedMotion === "reduce") {
      await expect(dialog).toHaveCSS("animation-name", "none");
      await expect(dialog).toHaveCSS("transition-property", "none");
      const running = await dialog.evaluate((el) => el.getAnimations({ subtree: true }).filter(a => a.playState === "running").length);
      expect(running).toBe(0);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(filter).toBeFocused();
    // Le changement de média est lu sans rechargement de la page.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(async () => milliseconds(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--motion-panel")))).toBe(0);
  });
}
