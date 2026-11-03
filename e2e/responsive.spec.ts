// Garde-fou de mise en page : à 360 px de large (les plus petits
// téléphones Android courants), aucun écran principal ne doit défiler à
// l'horizontale. Un débordement fait glisser toute la page sous le pouce.
//
// Les rangées qui défilent exprès (« À ressortir », tableau de la liste)
// défilent dans leur propre conteneur : elles ne comptent pas ici.

import { expect, test, type Page } from "@playwright/test";
import { E2E_NIGHT_SHARECODE } from "./global-setup";
import { loginAsOwner, ownerScreens } from "./helpers";

test.use({ viewport: { width: 360, height: 780 } });

async function horizontalOverflow(page: Page, label: string) {
  await page.waitForLoadState("networkidle");
  const { scroll, width } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    width: document.documentElement.clientWidth,
  }));
  return scroll > width ? [`${label} : ${scroll} px de contenu pour ${width} px`] : [];
}

for (const theme of ["light", "dark"]) {
  test(`pas de défilement horizontal à 360 px (${theme})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.context().addCookies([
      { name: "mpg_theme", value: theme, domain: "localhost", path: "/" },
    ]);
    const problems: string[] = [];

    await page.goto(`/n/${E2E_NIGHT_SHARECODE}`);
    problems.push(...(await horizontalOverflow(page, "page invité")));

    await loginAsOwner(page);
    for (const url of await ownerScreens()) {
      await page.goto(url);
      problems.push(...(await horizontalOverflow(page, url)));
    }

    expect(problems, problems.join("\n")).toEqual([]);
  });
}
