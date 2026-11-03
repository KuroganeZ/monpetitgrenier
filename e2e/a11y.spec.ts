// Audit d'accessibilité automatique (axe-core) des écrans principaux, en
// clair et en sombre.
//
// axe ne voit pas tout (ordre de tabulation, sens des libellés…), mais il
// attrape les régressions bêtes : contraste insuffisant, bouton icône sans
// nom, champ sans étiquette, rôle ARIA invalide. Règles WCAG 2.1 A et AA.
//
// Chaque test passe tous ses écrans avant d'échouer : le message liste
// toutes les violations d'un coup, écran par écran.

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { E2E_NIGHT_SHARECODE, E2E_OWNER } from "./global-setup";

const THEMES = ["light", "dark"] as const;

// Sans animation : axe mesurerait sinon des contrastes en plein fondu.
test.use({ contextOptions: { reducedMotion: "reduce" } });

async function setTheme(page: Page, theme: (typeof THEMES)[number]) {
  await page.context().addCookies([
    { name: "mpg_theme", value: theme, domain: "localhost", path: "/" },
  ]);
}

// Résumé lisible : « /settings — color-contrast (2) : … ».
async function audit(page: Page, label: string): Promise<string[]> {
  await page.waitForLoadState("networkidle");
  // Le <title> de generateMetadata arrive en streaming, et un
  // router.refresh() le remplace : on attend qu'il soit là.
  await expect(page).toHaveTitle(/\S/);
  // Les transitions de couleur (bouton qui vient d'être pressé…) doivent
  // être finies, sinon axe mesure une couleur intermédiaire. Les
  // animations en boucle (chargement, poussière de l'étagère) ne
  // finissent jamais : on les ignore.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (a) =>
          a.playState !== "running" ||
          !Number.isFinite(Number(a.effect?.getComputedTiming().endTime)),
      ),
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  return violations.map(
    (v) =>
      `${label} — ${v.id} (${v.nodes.length}) : ${v.help}\n` +
      v.nodes
        .slice(0, 5)
        .map(
          (n) =>
            `    ${n.target.join(" ")}\n` +
            `      ${(n.failureSummary ?? "").replace(/\s+/g, " ").slice(0, 300)}`,
        )
        .join("\n"),
  );
}

// Les identifiants de la fiche et de la soirée créées par global-setup.
async function seededIds() {
  const db = new PrismaClient({
    datasources: { db: { url: process.env.E2E_DATABASE_URL } },
  });
  try {
    const game = await db.game.findUniqueOrThrow({ where: { slug: "e2e-catan" } });
    const night = await db.night.findUniqueOrThrow({
      where: { shareCode: E2E_NIGHT_SHARECODE },
    });
    return { gameId: game.id, nightId: night.id };
  } finally {
    await db.$disconnect();
  }
}

for (const theme of THEMES) {
  test(`axe : écrans du propriétaire (${theme})`, async ({ page }) => {
    test.setTimeout(180_000);
    await setTheme(page, theme);
    const { gameId, nightId } = await seededIds();
    const problems: string[] = [];

    await page.goto("/login");
    problems.push(...(await audit(page, "/login")));

    await page.getByLabel("Email").fill(E2E_OWNER.email);
    await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));

    const screens = [
      "/",
      "/?view=table",
      "/shelf",
      `/library/${gameId}`,
      `/nights/${nightId}`,
      "/listes",
      "/library/new",
      "/settings",
    ];
    for (const url of screens) {
      await page.goto(url);
      problems.push(...(await audit(page, url)));
    }

    expect(problems, problems.join("\n")).toEqual([]);
  });

  test(`axe : page invité (${theme})`, async ({ page }) => {
    await setTheme(page, theme);
    const problems: string[] = [];

    await page.goto(`/n/${E2E_NIGHT_SHARECODE}`);
    problems.push(...(await audit(page, "invité, avant de rejoindre")));

    await page
      .getByPlaceholder("Ton prénom")
      .fill(`Axe-${Date.now().toString(36).slice(-5)}`);
    await page.getByRole("button", { name: "Rejoindre la soirée" }).click();
    const yes = page.getByRole("button", { name: "Oui", exact: true });
    await yes.click();
    // Réponse enregistrée : pendant l'envoi, le bouton est estompé et axe
    // y mesurerait un faux défaut de contraste.
    await expect(yes).toHaveAttribute("aria-pressed", "true");
    await expect(yes).toBeEnabled();
    await expect(
      page.getByRole("button", { name: /^voter pour ce jeu/i }).first(),
    ).toBeVisible();
    problems.push(...(await audit(page, "invité, présent")));

    expect(problems, problems.join("\n")).toEqual([]);
  });
}

test("clavier : lien d'évitement et menu ⋯", async ({ page }) => {
  const { gameId } = await seededIds();
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  await page.goto(`/library/${gameId}`);
  // Premier Tab : le lien d'évitement, qui envoie le focus sur le contenu.
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Aller au contenu" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main#contenu")).toBeFocused();

  // Menu ⋯ : Échap le referme et rend le focus au bouton.
  const more = page.getByLabel("Plus d'actions", { exact: true });
  const menu = page.locator("details", { has: more });
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(menu).toHaveAttribute("open", "");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await expect(menu).not.toHaveAttribute("open", "");
  await expect(more).toBeFocused();

  // Un clic en dehors (bord gauche du contenu, loin du menu) le referme.
  await more.click();
  await expect(menu).toHaveAttribute("open", "");
  await page.locator("main#contenu").click({ position: { x: 4, y: 4 } });
  await expect(menu).not.toHaveAttribute("open", "");
});
