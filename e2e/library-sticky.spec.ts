// Régression rapportée en recette (2048 × 671) : Griotte et le texte du
// groupe étaient collés à 4 rem, derrière la toolbar sticky plus haute.
// Les jeux de ce test n'existent que dans la base E2E jetable.
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { E2E_OWNER } from "./global-setup";
import { loginAsOwner } from "./helpers";

const tag = `griotte-scroll-${Date.now().toString(36)}`;

test.beforeAll(async () => {
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  try {
    const owner = await db.user.findUniqueOrThrow({ where: { email: E2E_OWNER.email } });
    // Plusieurs lignes même à 2048 px, et un deuxième groupe pour pouvoir
    // parcourir les limites de la première section.
    for (let i = 0; i < 16; i++) {
      await db.game.create({ data: {
        name: `${tag} ${i}`,
        slug: `${tag}-${i}`,
        minPlayers: 2,
        maxPlayers: 4,
        durationMin: 30,
        durationMax: 60,
        complexity: 2,
        personalNote: { create: { userId: owner.id, rating: i < 14 ? 10 : 9 } },
      } });
    }
  } finally {
    await db.$disconnect();
  }
});

test.afterAll(async () => {
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  try {
    await db.game.deleteMany({ where: { slug: { startsWith: `${tag}-` } } });
  } finally {
    await db.$disconnect();
  }
});

const selector = '[data-fold-section]:has(h3[data-tier="5"])';

async function scrollInsideGroup(page: Page) {
  const group = page.locator(selector).first();
  await expect(group).toBeVisible();
  await group.evaluate((section) => {
    const toolbar = document.querySelector<HTMLElement>("[data-library-toolbar]")!;
    window.scrollTo({ top: window.scrollY + section.getBoundingClientRect().top - toolbar.getBoundingClientRect().height + 30, behavior: "instant" });
  });
}

async function expectVisiblePinnedBand(page: Page) {
  await expect.poll(async () => page.locator(selector).first().evaluate((section) => {
    const toolbar = document.querySelector<HTMLElement>("[data-library-toolbar]")!;
    const heading = section.querySelector<HTMLElement>("h3")!;
    const mascot = heading.querySelector("img")!;
    const toolRect = toolbar.getBoundingClientRect();
    const band = heading.getBoundingClientRect();
    const icon = mascot.getBoundingClientRect();
    // Mesurer le chevauchement ET vérifier le hit-test réel : un simple
    // toBeVisible() accepterait une image recouverte par un autre z-index.
    const hit = document.elementFromPoint(icon.x + icon.width / 2, icon.top + 2);
    // Le bouton de sélection d'une carte (z10) se glissait aussi par-dessus
    // le bandeau dans la capture. Sonder toute la ligne hors arrondis.
    let bandOnTop = true;
    for (let x = band.left + 12; x < band.right - 12; x += 16) {
      if (!heading.contains(document.elementFromPoint(x, band.top + band.height / 2))) {
        bandOnTop = false;
        break;
      }
    }
    const offsetCorrect = Math.abs(band.top - toolRect.bottom - 4) <= 1;
    return {
      searchPinned: Math.abs(toolRect.top) <= 1,
      bandPinnedBelowToolbar: offsetCorrect && getComputedStyle(heading).position === "sticky",
      bandFullyBelowToolbar: band.top >= toolRect.bottom,
      bandOnTop,
      mascotFullyVisible: icon.top >= toolRect.bottom && icon.bottom <= band.bottom && heading.contains(hit),
      noPageOverflow: document.documentElement.scrollWidth <= window.innerWidth + 1,
    };
  })).toEqual({
    searchPinned: true,
    bandPinnedBelowToolbar: true,
    bandFullyBelowToolbar: true,
    bandOnTop: true,
    mascotFullyVisible: true,
    noPageOverflow: true,
  });
}

for (const viewport of [
  { width: 2048, height: 671 },
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
  { width: 320, height: 700 },
]) {
  test(`Griotte reste visible sous la recherche en défilement (${viewport.width}px)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await loginAsOwner(page);
    await page.goto("/");
    const field = page.getByRole("searchbox", { name: "Chercher dans ta ludothèque" });
    await expect(field).toBeVisible();
    await scrollInsideGroup(page);
    await expectVisiblePinnedBand(page);

    // Les pastilles ajoutent une ligne à la vraie toolbar. Le décalage
    // des intertitres doit suivre, pas rester figé à la valeur de l'accueil.
    await page.goto(`/?q=${encodeURIComponent(tag)}&players=3`);
    await expect(field).toHaveValue(tag);
    await scrollInsideGroup(page);
    await expectVisiblePinnedBand(page);

    // Retrait d'un filtre pendant le défilement : le titre doit rester
    // calé après la réponse serveur, sans perturber q ni perdre l'usage
    // de la recherche. Tout effacer est plus large (efface aussi q), i.e.
    // retirer uniquement ce qui change ici évite de changer le rayon.
    const toolbar = page.locator("[data-library-toolbar]");
    const withChip = (await toolbar.boundingBox())!.height;
    await page.getByRole("button", { name: "Retirer le filtre 3 joueurs", exact: true }).click();
    await expect(page).toHaveURL((url) => !url.searchParams.has("players") && url.searchParams.get("q") === tag);
    await expect(field).toHaveValue(tag);
    await expect.poll(async () => (await toolbar.boundingBox())!.height).toBeLessThan(withChip);
    await scrollInsideGroup(page);
    await expectVisiblePinnedBand(page);
    const heading = page.locator(selector).first().locator("h3");
    await heading.getByRole("button").click();
    await expect(heading.getByRole("button")).toHaveAttribute("aria-expanded", "false");
    await expect(heading.getByRole("button")).toBeFocused();
    await expect.poll(async () => {
      const band = await heading.boundingBox();
      const tools = await toolbar.boundingBox();
      return band != null && tools != null && band.y >= tools.y + tools.height - 1;
    }).toBe(true);
    await heading.getByRole("button").click();
    await expect(heading.getByRole("button")).toHaveAttribute("aria-expanded", "true");
  });
}

// Pas de pile de deux en-têtes fixes lorsque la hauteur disponible est
// déjà faible (orientation paysage ou zoom). La recherche reste sticky.
test("sur écran court, seuls les contrôles de recherche restent sticky", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 460 });
  await loginAsOwner(page);
  await page.goto(`/?q=${encodeURIComponent(tag)}&players=3`);
  await expect(page.locator(selector).first().locator("h3")).toHaveCSS("position", "static");
  await expect(page.locator("[data-library-toolbar]")).toHaveCSS("position", "sticky");
});
