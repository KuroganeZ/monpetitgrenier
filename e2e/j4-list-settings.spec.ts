import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { loginAsOwner } from "./helpers";
import { E2E_OWNER } from "./global-setup";

test("J4 : listes réelles, recherche stable, retour de prêt et réglages", async ({ page, context, request }, testInfo) => {
  test.setTimeout(150_000);
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const suffix = randomUUID().slice(0,7);
  const owner = await db.user.findUniqueOrThrow({ where:{ email:E2E_OWNER.email } });
  const player = await db.player.create({data:{name:"Élodie "+suffix,nameKey:"elodie "+suffix}});
  const makeGame = (name:string, extra: { parentGameId?:string; partedAt?:Date; journalKey?:string } = {}) => db.game.create({data:{name,slug:randomUUID(),minPlayers:1,maxPlayers:4,...extra}});
  const old = await makeGame("Ancien jeu très long à ranger au grenier "+suffix);
  const recent = await makeGame("Récent "+suffix);
  const child = await makeGame("Épopée extension "+suffix,{parentGameId:recent.id});
  const departed = await makeGame("Parti "+suffix,{partedAt:new Date()});
  const outside = await makeGame("Extérieur "+suffix,{partedAt:new Date(),journalKey:"exterieur "+suffix});
  const wish = await db.wish.create({data:{userId:owner.id,title:"Envie archivée "+suffix,key:"envie archivee "+suffix}});
  const loan = await db.loan.create({data:{gameId:old.id,playerId:player.id,lentAt:new Date(Date.now()-31*86400000)}});
  await db.loan.create({data:{gameId:recent.id,playerId:player.id,lentAt:new Date(Date.now()-3*86400000)}});
  await db.play.create({data:{gameId:outside.id,playedAt:new Date(),memory:"Souvenir extérieur "+suffix}});
  try {
    for (const route of ["/listes","/listes?liste=envies","/more","/settings"]) {
      const response=await request.get(route,{maxRedirects:0});
      expect(response.status()).toBeGreaterThanOrEqual(300); expect(response.status()).toBeLessThan(400);
    }
    await loginAsOwner(page);
    await context.addCookies([{name:"mpg_theme",value:"system",url:testInfo.project.use.baseURL!}]);
    const noOverflow = async () => await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    const audit = async () => {
      await page.waitForLoadState("networkidle");
      const {violations} = await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
      expect(violations,JSON.stringify(violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})))).toEqual([]);
    };
    for(const [width,height] of [[320,680],[390,844],[1440,1000]]){
      await page.setViewportSize({width,height});
      for(const colorScheme of ["light","dark"] as const){
        await page.emulateMedia({colorScheme,reducedMotion:"reduce"});
        await page.goto("/listes?retard=1&q="+suffix);
        const main=page.getByRole("main");
        await expect(main.getByRole("link",{name:new RegExp(old.name)})).toBeVisible();
        await expect(main.getByRole("link",{name:new RegExp(recent.name)})).toHaveCount(0);
        await expect(page.getByRole("button",{name:"Plus de 30 jours",exact:true})).toHaveAttribute("aria-pressed","true");
        await expect(page.getByRole("navigation",{name:"Listes",exact:true}).getByRole("link")).toHaveCount(4);
        await noOverflow();
        if(width===390)await audit();
        if(width===390||width===1440)await page.screenshot({path:testInfo.outputPath(`listes-${width}-${colorScheme}.png`),animations:"disabled"});
        await page.goto("/listes?liste=extensions&q="+encodeURIComponent("epopee "+suffix));
        // La recherche trouve des mots non contigus et ignore les accents.
        await page.getByRole("searchbox",{name:"Rechercher dans la liste"}).fill("epopee extension "+suffix);
        await expect(main.getByRole("link",{name:new RegExp(child.name)})).toBeVisible();
        await expect(main.getByRole("link",{name:new RegExp(recent.name)})).toBeVisible();
        await noOverflow();
        await page.goto("/listes?liste=achats&q="+suffix);
        await expect(main.getByRole("heading",{name:outside.name})).toBeVisible();
        await expect(main.getByLabel("Boîte de destination")).toBeVisible();
        await noOverflow();
        if(width===390)await audit();
        await page.goto("/listes?liste=partis&q="+suffix);
        await expect(main.getByRole("link",{name:new RegExp(departed.name)})).toBeVisible();
        await noOverflow();
        await page.goto("/more");
        await expect(main.getByRole("link",{name:/Partager ma ludothèque/})).toHaveAttribute("href","/settings#partage");
        await expect(main.getByRole("button",{name:"Se déconnecter"})).toBeVisible();
        await noOverflow();
        await page.goto("/settings");
        await expect(page.getByRole("navigation",{name:"Sujets de réglages"})).toBeVisible();
        await expect(page.getByRole("group",{name:"Navigation sur ordinateur"})).toBeVisible();
        await noOverflow();
        if(width===390)await audit();
        if(width===390||width===1440)await page.screenshot({path:testInfo.outputPath(`reglages-${width}-${colorScheme}.png`),animations:"disabled"});
      }
    }
    await page.setViewportSize({width:390,height:844});
    await page.goto("/listes?retard=1");
    const search=page.getByRole("searchbox",{name:"Rechercher dans la liste"});
    await search.fill("elo");
    await expect(page).toHaveURL(/q=elo/);
    await search.pressSequentially("die "+suffix);
    await expect(page).toHaveURL(/q=elodie/);
    await expect(search).toHaveValue("elodie "+suffix);
    await expect(search).toBeFocused();
    const main=page.getByRole("main");
    await expect(main.getByRole("link",{name:new RegExp(old.name)})).toBeVisible();
    await expect(main.getByRole("link",{name:new RegExp(recent.name)})).toHaveCount(0);
    const returnButton=main.getByRole("button",{name:new RegExp("Rendu : "+old.name)});
    await returnButton.click();
    const dialog=page.getByRole("dialog");
    await dialog.getByLabel("Note (facultative)").fill("Note recette");
    await dialog.getByRole("button",{name:"Annuler"}).click();
    await expect(dialog).toBeHidden();
    expect((await db.loan.findUniqueOrThrow({where:{id:loan.id}})).returnedAt).toBeNull();
    await returnButton.click();
    await dialog.getByLabel("Note (facultative)").fill("Note recette confirmée");
    await dialog.getByRole("button",{name:"Rendu",exact:true}).click();
    // Pendant le dialogue, l’arrière-plan est retiré de l’arbre accessible :
    // attendre la sauvegarde et la fermeture avant d’asserter la ligne.
    await expect.poll(async () => (await db.loan.findUniqueOrThrow({where:{id:loan.id}})).returnNote).toBe("Note recette confirmée");
    await expect(dialog).toBeHidden();
    await expect(main.getByRole("link",{name:new RegExp(old.name)})).toHaveCount(0);
    await page.goto("/listes?liste=envies&q="+suffix);
    await expect(main.getByText(wish.title,{exact:true})).toBeVisible();
    await expect(main.getByText(/Archive privée en lecture seule/)).toBeVisible();
    await expect(main.getByRole("button",{name:/Supprimer|Retirer des envies/})).toHaveCount(0);
    await page.setViewportSize({width:1440,height:1000});
    await page.goto("/settings");
    const mode=page.getByRole("group",{name:"Navigation sur ordinateur"});
    await mode.getByRole("button",{name:"En haut",exact:true}).click();
    await expect(page.locator(".mpg-owner")).toHaveAttribute("data-desktop-nav","top");
    await page.reload();
    await expect(page.locator(".mpg-owner")).toHaveAttribute("data-desktop-nav","top");
    await page.getByRole("button",{name:"Navigation PC : rail"}).click();
    await expect(mode.getByRole("button",{name:"Rail",exact:true})).toHaveAttribute("aria-pressed","true");
    await expect(page.locator(".mpg-owner")).toHaveAttribute("data-desktop-nav","rail");
  } finally {
    await db.wish.delete({where:{id:wish.id}});
    await db.game.deleteMany({where:{id:{in:[old.id,recent.id,child.id,departed.id,outside.id]}}});
    await db.player.delete({where:{id:player.id}});
    await db.$disconnect();
  }
});
