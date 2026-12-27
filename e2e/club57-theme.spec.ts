import { expect, test } from "@playwright/test";
import { loginAsOwner } from "./helpers";

test.use({ contextOptions: { reducedMotion: "reduce" } });

test("Club 57 : aperçu réel, clair/sombre et Auto suivent la préférence enregistrée", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await loginAsOwner(page);
  await page.goto("/settings");
  const owner = page.locator(".mpg-owner");
  const html = page.locator("html");
  const group = page.getByRole("group", { name: "Thème", exact: true });
  const light = group.getByRole("button", { name: "Clair", exact: true });
  const dark = group.getByRole("button", { name: "Sombre", exact: true });
  const auto = group.getByRole("button", { name: "Auto", exact: true });

  await expect(html).toHaveClass(/\bsystem\b/);
  await expect(owner).toHaveCSS("background-color", "rgb(34, 27, 24)");
  await expect(light.locator('[data-theme-preview="light"]')).toHaveCSS("background-color", "rgb(248, 237, 218)");
  await expect(dark.locator('[data-theme-preview="dark"]')).toHaveCSS("background-color", "rgb(34, 27, 24)");
  await expect(auto.locator("[data-theme-preview]")).toHaveCount(2);

  await light.click();
  await expect(light).toHaveAttribute("aria-pressed", "true");
  await expect(owner).toHaveCSS("background-color", "rgb(248, 237, 218)");
  await expect.poll(async () => (await page.context().cookies()).find(c => c.name === "mpg_theme")?.value).toBe("light");
  await page.reload();
  await expect(html).toHaveClass(/\blight\b/);
  await expect(owner).toHaveCSS("background-color", "rgb(248, 237, 218)");

  await dark.click();
  await expect(dark).toHaveAttribute("aria-pressed", "true");
  await expect(owner).toHaveCSS("background-color", "rgb(34, 27, 24)");
  await expect(light.locator('[data-theme-preview="light"]')).toHaveCSS("background-color", "rgb(248, 237, 218)");
  await expect.poll(async () => (await page.context().cookies()).find(c => c.name === "mpg_theme")?.value).toBe("dark");

  await auto.click();
  await expect(auto).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => (await page.context().cookies()).find(c => c.name === "mpg_theme")?.value).toBe("system");
  await expect(html).toHaveClass(/\bsystem\b/);
  await page.emulateMedia({ colorScheme: "light" });
  await expect(owner).toHaveCSS("background-color", "rgb(248, 237, 218)");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(owner).toHaveCSS("background-color", "rgb(34, 27, 24)");
});
