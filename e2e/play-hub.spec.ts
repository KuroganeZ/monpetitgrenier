import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { loginAsOwner, seededIds } from "./helpers";

test("Jouer priorise un brouillon connu, sans le modifier ; chemins métier et responsive conservés", async ({ page }) => {
  test.setTimeout(90000);
  await loginAsOwner(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { gameId } = await seededIds();
  await page.goto("/jouer");
  const main = page.locator("main");
  const resume = main.getByRole("link", { name: /Reprendre ta partie de E2E Catan/ });
  const direct = main.getByRole("link", { name: /^Lancer une partie/ });
  await expect(direct).toHaveAttribute("data-play-primary", "true");
  await expect(resume).toHaveCount(0);

  const key = `mpg:partie-en-cours:${gameId}`;
  const raw = JSON.stringify({
    direction: "HIGHEST",
    lines: [{ key: "p0", name: "Alex", score: 19 }, { key: "p1", name: "Noa", score: 19 }],
    turn: { index: 0, first: 0, round: 2 },
    clock: { accumulated: 30000, since: null },
    startedAt: new Date().toISOString(),
    mode: "compteur",
  });
  await page.evaluate(([k, value]) => {
    localStorage.setItem(k, value);
    localStorage.setItem("mpg:partie-en-cours:jeu-inexistant", value);
    localStorage.setItem("mpg:partie-en-cours:malforme", "{");
  }, [key, raw] as const);

  for (const theme of ["light", "dark"]) {
    await page.context().addCookies([{ name: "mpg_theme", value: theme, domain: "localhost", path: "/" }]);
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/jouer");
      await expect(resume).toBeVisible();
      await expect(resume).toHaveAttribute("href", `/parties/en-cours?jeu=${gameId}&reprendre=1`);
      await expect(resume).toContainText("Manche 2 · 2 joueurs");
      await expect(main.locator("[data-play-resume] a")).toHaveCount(1);
      await expect(direct).not.toHaveAttribute("data-play-primary", "true");
      const draftBox = await resume.boundingBox();
      const directBox = await direct.boundingBox();
      expect(draftBox!.y + draftBox!.height).toBeLessThan(directBox!.y);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await expect(main.getByRole("link", { name: /^Saisir un résultat/ })).toHaveAttribute("href", "/parties/nouvelle?mode=fini");
      await expect(main.getByRole("link", { name: /^Ce soir, on joue quoi/ })).toHaveAttribute("href", "/tonight");
      await expect(main.getByRole("link", { name: /^Mes soirées/ })).toHaveAttribute("href", "/nights");
      await expect(main.getByRole("link", { name: /^Journal des parties/ })).toHaveAttribute("href", "/history");
      await expect(main.getByRole("link", { name: "Organiser une soirée" })).toHaveCount(1);
      await expect(main.getByRole("region", { name: "La table", exact: true })).toBeVisible();
      expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe(raw);
      if (width === 390) {
        const { violations } = await new AxeBuilder({ page })
          .include("main")
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        expect(violations).toEqual([]);
      }
    }
  }

  await resume.click();
  await expect(page).toHaveURL(new RegExp(`/parties/en-cours\\?jeu=${gameId}&reprendre=1`));
  // La reprise réelle et les gardes du paramètre sont couvertes dans les
  // tests du compteur ; ici on garantit la bonne destination depuis jouer.
  await page.goto("/jouer");
  await page.evaluate(k => localStorage.removeItem(k), key);
  await page.reload();
  await expect(resume).toHaveCount(0);
  await expect(direct).toHaveAttribute("data-play-primary", "true");
});
