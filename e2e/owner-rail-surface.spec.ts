import { expect, test } from "@playwright/test";
import { loginAsOwner, seededIds } from "./helpers";

test("rail Club 57 : surface continue, navigation stable et clavier sur écran court", async ({ page }, testInfo) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await loginAsOwner(page);
  const { gameId } = await seededIds();
  const rail = page.locator("[data-owner-rail=true]");
  const primary = page.getByRole("navigation", { name: "Navigation principale", exact: true });
  const header = page.locator(".mpg-owner > header");
  for (const [width, height] of [[2048, 671], [1280, 800], [2048, 350]]) {
    await page.setViewportSize({ width, height });
    await page.goto(`/library/${gameId}`);
    await expect(rail).toHaveCSS("background-color", "rgb(255, 249, 237)");
    await expect(rail).toHaveCSS("border-right-width", "1px");
    const [bounds, head] = await Promise.all([rail.boundingBox(), header.boundingBox()]);
    expect(bounds!.x).toBe(0);
    expect(bounds!.y).toBeCloseTo(head!.y + head!.height, 0);
    expect(bounds!.height + bounds!.y).toBeGreaterThanOrEqual(height);
    await expect(primary.locator('a[aria-current="page"]')).toHaveAccessibleName("Ludothèque");
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({path:testInfo.outputPath(`rail-${width}-${height}.png`)});
    const context = page.getByRole("navigation", {name:"Navigation contextuelle"});
    const last = context.getByRole("link").last();
    await last.focus();
    await expect(last).toBeFocused();
    await expect(last).toBeInViewport();
    await page.keyboard.press("Shift+Tab");
    await expect(context.getByRole("link").nth(-2)).toBeFocused();
    // Revenir au début de la navigation après le défilement interne.
    await primary.getByRole("link",{name:"Ludothèque"}).focus();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(primary.getByRole("link",{name:"Ludothèque"})).toBeInViewport();
  }
  await page.setViewportSize({width:2048,height:671});
  await page.goto(`/library/${gameId}`);
  await page.emulateMedia({colorScheme:"dark"});
  await expect(rail).toHaveCSS("background-color", "rgb(48, 37, 31)");
  await page.screenshot({path:testInfo.outputPath("rail-dark.png")});
  await page.getByRole("button", {name:"Navigation PC : en haut"}).click();
  await expect(rail).toHaveCount(0);
  await expect(primary.locator('a[aria-current="page"]')).toHaveAccessibleName("Ludothèque");
  await expect(primary.getByRole("link",{name:"Journal"})).toBeVisible();
  await page.screenshot({path:testInfo.outputPath("top-dark.png")});
  await primary.getByRole("link",{name:"Journal"}).click();
  await expect(primary.locator('a[aria-current="page"]')).toHaveAccessibleName("Journal");
  await page.getByRole("button", {name:"Navigation PC : rail"}).click();
  await expect(rail).toHaveCSS("background-color", "rgb(48, 37, 31)");
  for(const width of [320,390,768]) {
    await page.setViewportSize({width,height:844});
    await page.goto(`/library/${gameId}`);
    if(width<768) await expect(rail).toBeHidden();
    else await expect(rail).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(primary.getByRole("link")).toHaveCount(4);
    await expect(primary.locator('a[aria-current="page"]')).toHaveAccessibleName("Ludothèque");
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({path:testInfo.outputPath(`mobile-${width}.png`)});
  }
});
