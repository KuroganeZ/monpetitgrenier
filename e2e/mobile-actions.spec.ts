import { expect, test } from "@playwright/test";
import { loginAsOwner } from "./helpers";

test("raccourcis mobiles, clavier et jeu chez des amis", async ({ page }) => {
  await loginAsOwner(page);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/more");
  await page.waitForLoadState("networkidle");
  const trigger = page.getByRole("button", { name: "Actions rapides" });
  const sheet = page.getByRole("dialog", { name: "Actions rapides" });
  await trigger.click();
  await expect(sheet.getByRole("link")).toHaveCount(4);
  await expect(sheet.getByRole("button", { name: "Fermer" })).toBeFocused();
  await expect.poll(() => sheet.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await trigger.click();
  await expect(sheet).toHaveCSS("animation-name", "none");
  await sheet.getByRole("link", { name: "Jeu hors collection" }).click();
  await expect(page).toHaveURL(/parties\/nouvelle\?hors=1/);
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("heading", { name: "Jeu hors collection" })).toBeVisible();
  await trigger.click();
  await expect(sheet.getByText("On enchaîne ?")).toBeVisible();
  await page.setViewportSize({ width: 900, height: 560 });
  await expect(sheet).toBeHidden();
  await expect(trigger).toBeHidden();
});
