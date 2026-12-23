import { expect, test } from "@playwright/test";
import { loginAsOwner } from "./helpers";

test("navigation du téléphone au bureau et accès au journal", async ({ page }) => {
  await loginAsOwner(page);
  const nav = page.getByRole("navigation", { name: "Navigation principale", exact: true });
  for (const width of [360, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/listes?liste=envies");
    await expect(nav.locator('a[aria-current="page"]')).toHaveCount(1);
    await expect(nav.locator('a[aria-current="page"]')).toHaveAccessibleName(width < 768 ? "Plus" : "Mes listes");
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await nav.getByRole("link", { name: "Parties", exact: true }).click();
    await expect(page).toHaveURL(/parties\/nouvelle/);
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await nav.getByRole("link", { name: "Plus", exact: true }).click();
  await page.getByRole("link", { name: "Mes acquisitions" }).click();
  await expect(page).toHaveURL(/liste=achats/);
  await page.getByRole("link", { name: "Journal · Historique", exact: true }).click();
  await expect(page).toHaveURL(/\/history$/);
});
