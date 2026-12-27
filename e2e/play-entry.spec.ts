// L'écran « Une partie » (bouton central de la barre du bas) : les deux
// portes (le mode dans l'URL), la recherche pendant la frappe, et la
// reprise d'une partie en direct laissée en plan sur le téléphone.

import { expect, test } from "@playwright/test";
import { loginAsOwner, seededIds } from "./helpers";

test("une partie : deux portes, recherche à la frappe, reprise du direct", async ({ page }) => {
  await loginAsOwner(page);
  const { gameId } = await seededIds();

  // ── Par défaut, la porte « Compter en direct » ──
  await page.goto("/parties/nouvelle");
  const doors = page.getByRole("navigation", { name: "Comment compter la partie" });
  await expect(doors.getByRole("link", { name: /Compter en direct/ })).toHaveAttribute(
    "aria-current",
    "true",
  );
  const list = page.getByRole("region", { name: "Toute la collection" });
  await expect(list.getByRole("link", { name: /^E2E Catan/ }).first()).toHaveAttribute(
    "href",
    `/parties/en-cours?jeu=${gameId}`,
  );
  // L'autre mode reste à portée, sur la ligne.
  await expect(
    list.getByRole("link", { name: "Saisir une partie déjà finie de E2E Catan" }),
  ).toHaveAttribute("href", `/parties/nouvelle?jeu=${gameId}`);

  // ── La porte « C'est déjà fini » ──
  await doors.getByRole("link", { name: /C'est déjà fini/ }).click();
  await page.waitForURL(/mode=fini/);
  await expect(list.getByRole("link", { name: /^E2E Catan/ }).first()).toHaveAttribute(
    "href",
    `/parties/nouvelle?jeu=${gameId}`,
  );
  await expect(
    list.getByRole("link", { name: "Compter les points en direct pour E2E Catan" }),
  ).toBeVisible();

  // ── La recherche filtre pendant la frappe, sans accents ni casse ──
  const search = page.getByRole("searchbox", { name: "Chercher un jeu" });
  await search.fill("zzz-aucun-jeu");
  await expect(page.getByText("Aucun jeu à ce nom")).toBeVisible();
  await search.fill("e2e CATAN");
  await expect(list.getByRole("link", { name: /^E2E Catan/ }).first()).toBeVisible();

  // ── Une partie en direct laissée en plan : la bannière de reprise ──
  const key = `mpg:partie-en-cours:${gameId}`;
  await page.evaluate(
    ([k, startedAt]) =>
      window.localStorage.setItem(
        k,
        JSON.stringify({
          direction: "HIGHEST",
          lines: [
            { key: "p0", name: "Alice", score: 3 },
            { key: "p1", name: "Bruno", score: 5 },
            { key: "p2", name: "Chloé", score: 1 },
          ],
          turn: { index: 1, first: 0, round: 2 },
          startedAt,
        }),
      ),
    [key, new Date(Date.now() - 12 * 60_000).toISOString()] as const,
  );
  await page.reload();
  const resume = page.getByRole("link", { name: /Reprendre ta partie de E2E Catan/ });
  await expect(resume).toBeVisible();
  await expect(resume).toContainText(/Manche 2 · 3 joueurs · commencée il y a 1[23] min/);
  await expect(resume).toHaveAttribute("href", `/parties/en-cours?jeu=${gameId}&reprendre=1`);

  // Sans brouillon, plus de bannière.
  await page.evaluate((k) => window.localStorage.removeItem(k), key);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Toute la collection" })).toBeVisible();
  await expect(resume).toHaveCount(0);
});
