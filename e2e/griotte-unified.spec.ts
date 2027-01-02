import {test, expect} from "@playwright/test";
import {PrismaClient} from "@prisma/client";
import {randomUUID,createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {writeFile,rm,mkdir} from "node:fs/promises";
import path from "node:path";
import {loginAsOwner} from "./helpers";

test("Griotte unifiée : choix réel, raccourcis, arbitre ciblé, retour et protection",async({page})=>{
  test.skip(process.env.MPG_GRIOTTE_UNIFIED!=="1","Recette isolée de la nouvelle navigation");
  const db=new PrismaClient({datasources:{db:{url:process.env.E2E_DATABASE_URL}}});
  const data=JSON.parse(readFileSync("e2e/fixtures/guide-v2.json","utf8"));
  const game=await db.game.create({data:{name:"Root recette unifiée",slug:randomUUID(),bggId:237182,minPlayers:2,maxPlayers:4,rulesGuide:{create:{content:data}}}});
  try{
    await loginAsOwner(page);
    for(const width of [320,390,1440]){
      await page.setViewportSize({width,height:900});
      await page.goto("/griotte");
      await expect(page.getByRole("region",{name:"Raccourcis essentiels"})).toBeVisible();
      await page.getByRole("link",{name:/But du jeu/}).click();
      await expect(page.getByRole("heading",{name:"Choisir un jeu · But du jeu"})).toBeVisible();
      await page.getByRole("link",{name:/Root recette unifiée/}).click();
      await expect(page.getByRole("heading",{name:"But du jeu",exact:true})).toBeVisible();
      await expect(page.getByRole("region",{name:"Raccourcis essentiels"})).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      const arbitrer=page.getByRole("link",{name:/Arbitrer Vérifier/});
      await expect(arbitrer).toHaveAttribute("href",`/griotte/arbitrer?jeu=${game.id}`);
      await arbitrer.click();
      await expect(page.getByRole("heading",{name:"Arbitrer une situation"})).toBeVisible();
      await expect(page.getByRole("region",{name:"Raccourcis essentiels"})).toBeVisible();
      await expect(page.getByRole("button",{name:"Commencer · édition confirmée"})).toBeEnabled();
      await page.getByRole("button",{name:"Commencer · édition confirmée"}).click();
      await expect(page.getByRole("button",{name:"Je ne sais pas"})).toBeVisible();
      await page.getByRole("button",{name:"Je ne sais pas"}).click();
      await expect(page.getByRole("button",{name:"Je ne peux pas le confirmer"})).toBeVisible();
      await page.getByRole("button",{name:"Je ne peux pas le confirmer"}).click();
      await expect(page.getByRole("navigation",{name:"Parcours"})).toBeAttached();
      await expect(page.getByRole("status").filter({hasText:"Vérification en cours"})).toHaveCount(0);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    }
    await page.goto("/griotte");
    await page.getByRole("searchbox",{name:"Rechercher un jeu, une règle ou un terme"}).fill("mélange la défausse");
    await expect(page.getByRole("link",{name:/Root recette unifiée/})).toBeVisible();
    await page.getByRole("link",{name:/Root recette unifiée/}).click();
    await expect(page.getByText("Résultats pour « mélange la défausse »",{exact:true})).toBeVisible();
    await expect(page.getByRole("link",{name:"La marée",exact:true})).toBeVisible();
    const before=await db.griottePhysicalEvent.count();
    // A streamed RSC 404 can have status 200; denial is the visible not-found
    // boundary, not the transport status. Verify no game/rule content leaks.
    await page.goto(`/griotte/jeu/${game.id}?party=${randomUUID()}`);
    await expect(page.getByRole("heading",{name:"Page introuvable"})).toBeVisible();
    await expect(page.getByRole("region",{name:"Raccourcis essentiels"})).toHaveCount(0);
    expect(await db.griottePhysicalEvent.count()).toBe(before);
  }finally{
    await db.griotteCase.deleteMany({where:{gameId:game.id}});
    await db.game.delete({where:{id:game.id}});
    await db.$disconnect();
  }
});

test("Griotte unifiée : accès matériel sans valider le parcours",async({page})=>{
  test.skip(process.env.MPG_GRIOTTE_UNIFIED!=="1","Recette isolée de la nouvelle navigation");
  const db=new PrismaClient({datasources:{db:{url:process.env.E2E_DATABASE_URL}}});
  const data=JSON.parse(readFileSync("e2e/fixtures/guide-v2.json","utf8"));
  const pack=JSON.parse(readFileSync("e2e/fixtures/learning-pack/apprentissage.json","utf8"));
  const game=await db.game.create({data:{name:"Port fictif R50",slug:randomUUID(),minPlayers:2,maxPlayers:3,rulesGuide:{create:{content:{...data,apprentissageV1:pack}}}}});
  const assetsDir=process.env.RULEBOOKS_DIR??path.resolve(process.env.CI?".next/standalone":".",".rulebooks");
  const assets=["port","navire"].map(assetId=>({assetId,file:path.join(assetsDir,"guide-"+createHash("sha256").update(JSON.stringify([game.id,pack.version,assetId])).digest("hex")+".webp")}));
  try{
    await mkdir(assetsDir,{recursive:true});
    for(const asset of assets)await writeFile(asset.file,readFileSync("e2e/fixtures/learning-pack/assets/"+asset.assetId+".webp"));
    await loginAsOwner(page);
    await page.setViewportSize({width:390,height:844});
    await page.goto(`/griotte/jeu/${game.id}?mode=materiel`);
    await expect(page.getByRole("heading",{name:"Préparons Port fictif R50"})).toBeVisible();
    await expect(page.getByText(/Ce parcours couvre les configurations proposées/)).toBeVisible();
    await expect(page.getByText(/Ce parcours est réservé au jeu de base/)).toHaveCount(0);
    await page.getByRole("button",{name:"2",exact:true}).click();
    await page.getByRole("button",{name:"Sortir le matériel"}).click();
    await expect(page.getByText("2 navires",{exact:true})).toBeVisible();
    await page.getByRole("checkbox",{name:"Matériel prêt : Navires"}).check();
    await expect(page.getByText("1 / 2 groupes prêts")).toBeVisible();
    await page.getByRole("link",{name:"Ouvrir le parcours"}).click();
    await expect(page.getByRole("button",{name:"Passer aux étapes"})).toBeVisible();
    await page.getByRole("button",{name:"Passer aux étapes"}).click();
    await expect(page.getByRole("button",{name:/^Matériel/})).toBeVisible();
    await page.getByRole("link",{name:/Mise en place Matériel/}).click();
    await expect(page.getByText("1 / 2 groupes prêts")).toBeVisible();
    await page.getByRole("link",{name:"Ouvrir le parcours"}).click();
    await expect(page.getByRole("button",{name:/^Matériel/})).toBeVisible();
    await expect(page.getByRole("button",{name:"Passer aux étapes"})).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  }finally{
    for(const asset of assets)await rm(asset.file,{force:true});
    await db.game.delete({where:{id:game.id}});await db.$disconnect();
  }
});
