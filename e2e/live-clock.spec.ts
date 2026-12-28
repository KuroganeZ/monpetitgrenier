import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { loginAsOwner } from "./helpers";
import { dragLeft } from "./swipe-helpers";

test("chrono en pause, reprise et récapitulatif de la partie", async ({ page }) => {
  const url = process.env.E2E_DATABASE_URL;
  if (!url) throw new Error("E2E_DATABASE_URL manquante");
  const db = new PrismaClient({ datasources: { db: { url } } });
  // Ne pas modifier la dernière tablée de Catan, utilisée par les autres parcours.
  const { id: gameId } = await db.game.create({
    data: { name: "Test chrono", slug: "chrono-" + Date.now(), minPlayers: 1, maxPlayers: 12 },
  });
  try {
    await loginAsOwner(page);
    await page.goto("/parties/en-cours?jeu=" + gameId);
    await page.waitForLoadState("networkidle");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const names = page.getByLabel("Prénom du joueur");
    if (await names.count() < 2) await button("Ajouter un joueur").click();
    await names.first().fill("Mila");
    await names.nth(1).fill("Nino");
    await button("C'est parti").click();
    const turn = page.getByRole("region", { name: "Tour de jeu" });
    await expect(turn).toContainText("Mila");
    // Un geste de zoom interrompu ne doit pas changer le joueur actif.
    for (const end of ["pointercancel", "second-touch"] as const) {
      await dragLeft(turn, end);
      await expect(turn).toContainText("Mila");
    }
    await dragLeft(turn, "pointerup");
    await expect(turn).toContainText("Nino");
    await button("Précédent").click();
    await expect(turn).toContainText("Mila");
    await button("Suivant").click();
    await expect(turn).toContainText("Nino");
    await button("Précédent").click();
    await turn.getByText("C'est à Mila", { exact: true }).waitFor();
    const clock = page.getByRole("timer");
    await expect(clock).not.toHaveText("00:00:00");
    await button("Pause").click();
    await expect(button("Relancer")).toBeVisible();
    const time = await clock.innerText();
    await page.reload();
    await button("Reprendre").click();
    await expect(clock).toHaveText(time);
    await expect(button("Relancer")).toBeVisible();
    await button("Terminer la partie").click();
    const note = "Chrono " + Date.now();
    await page.getByLabel("Souvenir de la partie").fill(note);
    await button("Enregistrer").click();
    await expect(page.getByRole("dialog")).toContainText(time);
    await page.goto("/history");
    await page.getByRole("button", { name: /Détail : Test chrono/ }).first().click();
    const detail = page.getByRole("dialog", { name: "Détail de la partie" });
    await expect(detail.locator("blockquote")).toContainText(note);
    await expect(detail).toContainText(time);
  } finally {
    await db.game.delete({ where: { id: gameId } });
    await db.$disconnect();
  }
});
