// Liste de cadeaux : le propriétaire crée le lien dans les Paramètres, un
// proche sans compte réserve un jeu de la wishlist, un autre proche le voit
// pris, le propriétaire (même sur son propre lien) ne voit pas lequel. Le
// proche annule, réserve à nouveau ; le jeu passe en collection et la
// réservation disparaît ; enfin le lien est coupé.

import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { loginAsOwner } from "./helpers";

const GAME = "E2E Cadeau";
const SLUG = "e2e-cadeau";

function prisma() {
  return new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
}

function item(page: Page) {
  return page.getByTestId("gift-item").filter({ hasText: GAME });
}

test("réserver un cadeau sans que le propriétaire voie lequel", async ({
  page,
  browser,
}, testInfo) => {
  const db = prisma();
  // Un jeu de wishlist à lui seul : les autres specs ne le voient pas
  // bouger, et il repart à zéro à chaque run.
  await db.game.deleteMany({ where: { slug: SLUG } });
  const game = await db.game.create({
    data: { name: GAME, slug: SLUG, minPlayers: 2, maxPlayers: 4, wishlist: true },
  });

  try {
    page.on("dialog", (d) => d.accept());
    await loginAsOwner(page);
    await page.goto("/settings#partage");
    const create = page.getByRole("button", { name: "Créer le lien de la liste" });
    const cut = page.getByRole("button", { name: "Couper la liste" });
    await expect(create.or(cut)).toBeVisible();
    if (await cut.isVisible()) await cut.click();
    await create.click();
    const shown = page.getByTestId("gift-list-url");
    await expect(shown).toContainText("/cadeaux/");
    const path = new URL((await shown.textContent())!.trim()).pathname;

    const ctx = () => browser.newContext({ baseURL: testInfo.project.use.baseURL });

    // Un proche réserve.
    const marie = await (await ctx()).newPage();
    await marie.goto(path);
    await expect(marie.getByRole("heading", { level: 1 })).toContainText("Des idées de cadeaux pour");
    await item(marie).getByRole("button", { name: `Offrir ${GAME}` }).click();
    await item(marie).getByLabel("Ton prénom").fill("Marie");
    await item(marie).getByRole("button", { name: "Réserver" }).click();
    await expect(item(marie)).toContainText("Réservé par toi (Marie)");

    // Un autre proche le voit pris, sans le prénom.
    const paul = await (await ctx()).newPage();
    await paul.goto(path);
    await expect(item(paul)).toContainText("Déjà réservé");
    await expect(item(paul)).not.toContainText("Marie");
    await expect(item(paul).getByRole("button", { name: `Offrir ${GAME}` })).toHaveCount(0);

    // Le propriétaire, sur son propre lien : rien ne se voit.
    await page.goto(path);
    await expect(page.getByText("Les réservations te sont cachées")).toBeVisible();
    await expect(item(page)).toBeVisible();
    await expect(item(page)).not.toContainText("réservé");
    await expect(item(page).getByRole("button")).toHaveCount(0);
    // Ni dans sa wishlist.
    await page.goto("/?status=wishlist");
    await expect(page.getByText(GAME).first()).toBeVisible();
    await expect(page.getByText("Déjà réservé")).toHaveCount(0);
    await expect(page.getByText("Marie")).toHaveCount(0);

    // Marie annule : le jeu redevient libre.
    await item(marie).getByRole("button", { name: `Annuler la réservation de ${GAME}` }).click();
    await expect(item(marie).getByRole("button", { name: `Offrir ${GAME}` })).toBeVisible();

    // Elle le reprend (prénom retenu par le navigateur), puis le jeu arrive en collection :
    // il quitte la liste, et sa réservation avec.
    await marie.reload();
    await item(marie).getByRole("button", { name: `Offrir ${GAME}` }).click();
    await expect(item(marie).getByLabel("Ton prénom")).toHaveValue("Marie");
    await item(marie).getByRole("button", { name: "Réserver" }).click();
    await expect(item(marie)).toContainText("Réservé par toi (Marie)");
    await db.game.update({ where: { id: game.id }, data: { wishlist: false } });
    await marie.reload();
    await expect(item(marie)).toHaveCount(0);
    expect(await db.giftReservation.count({ where: { gameId: game.id } })).toBe(0);

    // Couper la liste : le lien ne mène plus nulle part.
    await page.goto("/settings#partage");
    await page.getByRole("button", { name: "Couper la liste" }).click();
    await expect(page.getByRole("button", { name: "Créer le lien de la liste" })).toBeVisible();
    await paul.goto(path);
    await expect(paul.getByRole("heading", { name: "Liste de cadeaux introuvable" })).toBeVisible();
  } finally {
    await db.game.deleteMany({ where: { slug: SLUG } });
    await db.$disconnect();
  }
});
