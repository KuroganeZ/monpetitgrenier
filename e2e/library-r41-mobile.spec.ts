import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { E2E_OWNER } from "./global-setup";
import { loginAsOwner, openLibraryControls } from "./helpers";

test("R41 mobile : cartes d'abord, brouillon atomique, envies et étagères", async ({ page }) => {
  test.setTimeout(120_000);
  const db = new PrismaClient({datasources:{db:{url:process.env.E2E_DATABASE_URL}}});
  const owner = await db.user.findUniqueOrThrow({where:{email:E2E_OWNER.email}});
  const prefix = "R41-" + randomUUID().slice(0,8);
  const games: string[] = [];
  try {
    for (const [i, duration, players, focus] of [[0, 30, 2, true], [1, null, 2, false], [2, 60, 4, true]] as const) {
      const row = await db.game.create({data:{
        name:prefix+" "+i, slug:randomUUID(), minPlayers:players,maxPlayers:players,
        durationMin:duration, durationMax:duration, complexity:3.2,
        personalNote:{create:{userId:owner.id,rating:10}},
        ...(focus?{focusPlans:{create:{ownerId:owner.id,play:true,learn:i===2}}}:{})
      }});
      games.push(row.id);
    }
    await loginAsOwner(page);
    for(const width of [320,390,430]) {
      await page.setViewportSize({width,height:844});
      await page.goto("/");
      const toolbar = page.getByRole("navigation",{name:"Rayons de la ludothèque"});
      await expect(toolbar).toHaveCount(0);
      await expect(page.getByRole("navigation",{name:"Une envie ?"})).toHaveCount(0);
      await expect(page.getByRole("button",{name:/^Filtres/})).toBeVisible();
      const card = page.locator("[data-library-catalogue] [data-game-card]").first();
      await expect(card).toBeVisible();
      const box = await card.boundingBox();
      expect(box!.y).toBeLessThan(560);
      if (width>=390) expect(box!.y+box!.height).toBeLessThan(780);
      const measured = await page.evaluate(()=>({w:innerWidth, scroll:document.documentElement.scrollWidth}));
      expect(measured.scroll).toBeLessThanOrEqual(measured.w+1);
    }
    await page.goto("/?q="+encodeURIComponent(prefix));
    const {controls,commit} = await openLibraryControls(page);
    await controls.getByRole("combobox",{name:"Étagère"}).selectOption("bientot");
    await controls.getByRole("combobox",{name:"Trier les jeux"}).selectOption("nom");
    await controls.getByRole("button",{name:"Vue liste"}).click();
    await expect(page).toHaveURL(url=>!url.searchParams.has("rayon")&&!url.searchParams.has("sort")&&!url.searchParams.has("view"));
    await expect(controls.getByRole("button",{name:"Voir 2 jeux"})).toBeVisible();
    await controls.getByRole("group",{name:"Une envie ?"}).getByRole("button",{name:/En 30 min/}).click();
    await expect(controls.getByRole("button",{name:"Voir 1 jeu"})).toBeVisible();
    await commit();
    await expect(page).toHaveURL(url=>url.searchParams.get("rayon")==="bientot"&&url.searchParams.get("sort")==="nom"&&url.searchParams.get("view")==="table"&&url.searchParams.get("connus")==="1"&&url.searchParams.get("maxDuration")==="30");
    await expect(page.locator("[data-library-search-status]")).toHaveText(/1 sur/);
    const opened = await openLibraryControls(page);
    await opened.controls.getByRole("combobox",{name:"Étagère"}).selectOption("collection");
    await opened.controls.getByRole("button",{name:"Tout effacer"}).click();
    await expect(opened.controls.getByRole("button",{name:"Voir 3 jeux"})).toBeVisible();
    await opened.cancel();
    await expect(page).toHaveURL(url=>url.searchParams.get("rayon")==="bientot");
    const again = await openLibraryControls(page);
    await expect(again.controls.getByRole("combobox",{name:"Étagère"})).toHaveValue("bientot");
    await again.controls.getByRole("button",{name:"Tout effacer"}).click();
    await again.commit();
    await expect(page).toHaveURL(url=>url.searchParams.get("q")===prefix&&[...url.searchParams.keys()].length===1);
    await expect(page.locator("[data-library-search-status]")).toHaveText(/3 sur/);
    // Le même rayon et tri restent immédiatement disponibles sur PC.
    await page.setViewportSize({width:1280,height:900});
    await page.goto("/?q="+encodeURIComponent(prefix)+"&sort=nom&ordre=inverse");
    await expect(page.getByRole("combobox",{name:"Étagère"})).toBeVisible();
    await expect(page.getByRole("combobox",{name:"Trier les jeux"})).toHaveValue("nom");
    const desktopDialog = page.getByRole("dialog",{name:/^Filtres/});
    await page.getByRole("button",{name:/^Filtres/}).click();
    await desktopDialog.locator("#filtre-type summary").click();
    await desktopDialog.getByLabel("Masquer les extensions").check();
    await desktopDialog.getByRole("button",{name:/Voir 3 jeux/}).click();
    await expect(page).toHaveURL(url=>url.searchParams.get("hideExt")==="1"&&url.searchParams.get("ordre")==="inverse");
  } finally {
    await db.game.deleteMany({where:{id:{in:games}}});
    await db.$disconnect();
  }
});
