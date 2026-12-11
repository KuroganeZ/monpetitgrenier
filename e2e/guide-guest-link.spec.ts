// Lien invité d'un guide (/g/[code]) inconnu ou coupé : l'ami voit
// « Ce guide n'est pas disponible », même avant (ou sans) JavaScript.

import { expect, test } from "@playwright/test";

const UNAVAILABLE = "Ce guide n'est pas disponible";

test("un lien de guide inconnu affiche que le guide n'est pas disponible", async ({ browser }) => {
  for (const javaScriptEnabled of [true, false]) {
    const ctx = await browser.newContext({ javaScriptEnabled });
    const page = await ctx.newPage();
    for (const path of ["/g/lien-inconnu", "/g/lien-inconnu/regles", "/g/lien-inconnu/etape/x"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: UNAVAILABLE })).toBeVisible();
    }
    await ctx.close();
  }
});
