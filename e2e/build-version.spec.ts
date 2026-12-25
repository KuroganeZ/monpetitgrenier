import { expect, test } from "@playwright/test";
import { loginAsOwner } from "./helpers";

test("la version compilée est visible dans Plus sur mobile et ordinateur", async ({ page }) => {
  await loginAsOwner(page);
  await page.goto("/more");
  const version = page.getByTestId("build-version");
  const expected = process.env.MPG_BUILD_VERSION && process.env.MPG_BUILD_COMMIT
    ? `Version ${process.env.MPG_BUILD_VERSION} · ${process.env.MPG_BUILD_COMMIT.slice(0, 7)}`
    : "Version non identifiée";
  if (process.env.GITHUB_ACTIONS === "true") expect(expected).not.toBe("Version non identifiée");
  await expect(version).toHaveText(expected);
  await expect(version).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(version).toHaveText(expected);
  await expect(version).toBeVisible();
});
