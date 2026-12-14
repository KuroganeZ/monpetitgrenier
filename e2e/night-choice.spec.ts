import { expect, test } from "@playwright/test";
import { E2E_NIGHT_SHARECODE } from "./global-setup";
import { loginAsOwner, seededIds } from "./helpers";

test("le jeu retenu survit au rechargement et son retrait est visible des invités", async ({ page, browser }) => {
  const { nightId } = await seededIds();
  await loginAsOwner(page);
  await page.goto(`/nights/${nightId}`);
  const select = page.getByRole("combobox", { name: /Jeu à annoncer/ });
  await expect(select).toBeVisible();
  await page.waitForLoadState("networkidle");
  const option = select.locator("option").filter({ hasText: "E2E Catan" });
  await select.selectOption(await option.getAttribute("value") ?? "");
  await page.getByRole("button", { name: "Confirmer le jeu", exact: true }).click();
  const choice = page.getByRole("region", { name: "Jeu retenu", exact: true });
  await expect(choice).toContainText("E2E Catan");
  await page.reload();
  await expect(choice).toContainText("E2E Catan");

  const guest = await browser.newPage();
  try {
    await guest.goto(`/n/${E2E_NIGHT_SHARECODE}`);
    await guest.getByPlaceholder("Ton prénom").fill("Lou-" + Date.now().toString(36));
    await guest.getByRole("button", { name: "Rejoindre la soirée" }).click();
    await guest.getByRole("button", { name: "Oui", exact: true }).click();
    const announcement = guest.getByRole("region", { name: "Jeu retenu", exact: true });
    await expect(announcement).toContainText("E2E Catan");
    await expect(guest.getByRole("button", { name: "Retirer le choix" })).toHaveCount(0);
    await page.getByRole("button", { name: "Retirer le choix", exact: true }).click();
    await expect(choice).toHaveCount(0);
    await guest.reload();
    await expect(guest.getByRole("navigation", { name: "Ma soirée" })).toBeVisible();
    await expect(announcement).toHaveCount(0);
  } finally {
    await guest.close();
  }
});
