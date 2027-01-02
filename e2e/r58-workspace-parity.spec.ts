import {expect,test} from "@playwright/test";
import {PrismaClient} from "@prisma/client";
import {randomBytes,randomUUID} from "node:crypto";
import {readFile,mkdir} from "node:fs/promises";
import path from "node:path";
import {loginAsOwner} from "./helpers";
import {E2E_OWNER} from "./global-setup";

test("R58 : même catalogue, fiche et Griotte Club57, capacités distinctes",async({page,browser},testInfo)=>{
 test.skip(process.env.MPG_GRIOTTE_UNIFIED!=="1","Recette isolee de la parite Griotte unifiee");
 test.setTimeout(240_000);
 const db=new PrismaClient({datasources:{db:{url:process.env.E2E_DATABASE_URL}}});
 const owner=await db.user.findUniqueOrThrow({where:{email:E2E_OWNER.email}});
 const token="g56_"+randomBytes(32).toString("base64url"),base="/l/"+token,origin=testInfo.project.use.baseURL!;
 const fixture=JSON.parse(await readFile("e2e/fixtures/guide-v2.json","utf8")),pack=JSON.parse(await readFile("e2e/fixtures/learning-pack/apprentissage.json","utf8"));
 const canary="R58-SECRET-RANGEMENT",comment="R58 Avis de l’hôte : intéressant à deux.",metaCanary="R58-SIGNED-SECRET";
 fixture.sources[0].fichier="https://private.invalid/document?token="+metaCanary;
 const tag=await db.gameType.create({data:{name:"R58 Exploration",category:"MECHANIC",emoji:"🧭"}});
 const game=await db.game.create({data:{name:"R58 Atlas ludique",slug:randomUUID(),minPlayers:2,maxPlayers:4,durationMin:60,durationMax:90,complexity:3,minAge:12,bggRating:7.7,setupMinutes:10,explainMinutes:15,description:"Un itinéraire fictif pour découvrir trois îles et collecter des étoiles.",designer:"Auteur fictif",publisher:"Éditeur fictif",storageLocation:canary,types:{connect:{id:tag.id}},personalNote:{create:{userId:owner.id,rating:8.5,comment,priceCents:98765}},rulesGuide:{create:{content:{...fixture,apprentissageV1:pack}}}}});
 const ext=await db.game.create({data:{name:"R58 Atlas extension",slug:randomUUID(),parentGameId:game.id,minPlayers:2,maxPlayers:4}});
 const others=await Promise.all(["R58 Escale", "R58 Jardin", "R58 Mer"].map((name,i)=>db.game.create({data:{name,slug:randomUUID(),minPlayers:2,maxPlayers:3,durationMin:20+i*15,durationMax:30+i*15,complexity:2+i/2,personalNote:{create:{userId:owner.id,rating:7.5-i/2}}}})));
 const guest=await browser.newContext({baseURL:origin,viewport:{width:390,height:844},reducedMotion:"reduce"}),friend=await guest.newPage();
 const ownDetail="/library/"+game.id,guestDetail=base+"/jeux/"+game.id,ownHub="/griotte/jeu/"+game.id,guestHub=base+"/griotte/jeu/"+game.id;
 const shots=process.env.R58_SCREENSHOTS_DIR;
 async function shot(p:typeof page,name:string){if(shots){await mkdir(shots,{recursive:true});await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:path.join(shots,name+".png"),animations:"disabled",fullPage:false});}}
 async function safe(p:typeof page){
   const html=await p.content();for(const secret of [canary,metaCanary,"98765","priceCents","storageLocation","passwordHash"])expect(html).not.toContain(secret);
   const foreign=await p.locator("a[href]").evaluateAll((as,root)=>as.map(a=>a.getAttribute("href")||"").filter(h=>h.startsWith("/")&&h!==root&&!h.startsWith(root+"/")&&!h.startsWith(root+"?")),base);
   expect(foreign).toEqual([]);
   expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 try{
 await db.user.update({where:{id:owner.id},data:{workspaceGuestCode:token}});
 await loginAsOwner(page);
 for(const [device,width,height] of [["mobile",390,844],["desktop",1440,1000]] as const){
  await page.setViewportSize({width,height});await friend.setViewportSize({width,height});
  for(const theme of ["light","dark"] as const){
   await page.context().addCookies([{name:"mpg_theme",value:theme,url:origin}]);await guest.addCookies([{name:"mpg_theme",value:theme,url:origin}]);
   await page.goto("/?q=R58");await friend.goto(base+"?q=R58");await expect(page.locator("[data-library-page]")).toBeVisible();await expect(friend.locator("[data-library-page]")).toBeVisible();
   await expect(friend.getByRole("navigation",{name:"Navigation invitée"})).toBeVisible();await expect(friend.getByRole("link",{name:/R58 Atlas ludique/})).toBeVisible();await expect(friend.getByRole("button",{name:"Filtres"})).toBeVisible();await safe(friend);
   expect(await friend.locator("html").getAttribute("class")).toContain(theme);await shot(page,`${device}-${theme}-catalogue-owner`);await shot(friend,`${device}-${theme}-catalogue-guest`);
   await page.goto(ownDetail);await friend.goto(guestDetail);for(const p of [page,friend]){await expect(p.locator("[data-game-detail-hero]")).toBeVisible();await expect(p.locator("[data-detail-preparation]")).toBeVisible();}
   await expect(friend.getByText(comment)).toBeVisible();await expect(friend.getByText("Note : 8,5/10")).toBeVisible();await expect(friend.getByRole("button",{name:/Modifier ma note|Supprimer|Jouer une partie|Ajouter/})).toHaveCount(0);await safe(friend);await shot(page,`${device}-${theme}-fiche-owner`);await shot(friend,`${device}-${theme}-fiche-guest`);
   await page.goto("/griotte");await friend.goto(base+"/griotte");for(const p of [page,friend]){await expect(p.getByRole("heading",{level:1,name:"Griotte"})).toBeVisible();await expect(p.getByRole("heading",{name:"Les essentiels"})).toBeVisible();}
   await expect(friend.getByText("Réservé aux sessions de l’hôte")).toBeVisible();await expect(friend.getByRole("link",{name:/Arbitrer/})).toHaveCount(0);await safe(friend);await shot(page,`${device}-${theme}-griotte-owner`);await shot(friend,`${device}-${theme}-griotte-guest`);
   await page.goto(ownHub);await friend.goto(guestHub);for(const p of [page,friend])await expect(p.getByRole("heading",{level:1,name:game.name})).toBeVisible();await safe(friend);await shot(page,`${device}-${theme}-hub-owner`);await shot(friend,`${device}-${theme}-hub-guest`);
  }
 }
 await friend.setViewportSize({width:320,height:680});await friend.goto(base+"?q=R58&sort=prix&rayon=prets");await safe(friend);await expect(friend.getByRole("link",{name:/R58 Atlas ludique/})).toBeVisible();await friend.getByRole("button",{name:"Filtres"}).click();await expect(friend.getByRole("dialog")).toBeVisible();await expect(friend.getByRole("option",{name:/Prêts en cours|Jeux oubliés|Les plus chers|Par rangement/})).toHaveCount(0);await friend.getByRole("button",{name:"Annuler"}).click();
 await friend.goto(base+"?q=R58&view=table");await expect(friend.getByRole("link",{name:"R58 Atlas ludique",exact:true})).toBeVisible();await expect(friend.getByRole("columnheader",{name:/Prix|Rangement|Dernière partie|Parties/})).toHaveCount(0);await safe(friend);
 await friend.goto(guestDetail+"?onglet=parties");await expect(friend.getByText(comment)).toBeVisible();await expect(friend.getByRole("link",{name:"Nos parties"})).toHaveCount(0);
 await friend.getByText("Types et jeux similaires").click();await friend.getByRole("link",{name:/R58 Exploration/}).click();await expect(friend).toHaveURL(/tags=/);await expect(friend.getByRole("link",{name:/R58 Atlas ludique/})).toBeVisible();
 await friend.goto(guestHub);await friend.getByRole("link",{name:/But du jeu/}).click();await expect(friend.getByRole("heading",{name:"But du jeu",exact:true})).toBeVisible();
 await friend.goto(guestHub+"?mode=apprendre");await expect(friend.getByRole("button",{name:"2",exact:true})).toBeVisible();await friend.getByRole("button",{name:"2",exact:true}).click();await friend.getByRole("button",{name:"Sortir le matériel"}).click();await expect(friend.getByRole("checkbox",{name:"Matériel prêt : Navires"})).toBeVisible();
 // Hidden setup and goal links must not expose spoiler id/title/inline label in the new hub.
 const hiddenId="r58-hidden-setup",hiddenTitle="Mise en place R58-REVELATION-CANARY",hiddenLabel="R58-SECRET-LABEL";
 const hidden={...fixture.fiches[0],id:hiddenId,titre:hiddenTitle,spoiler:true};
 const intro={titre:"But neutre",objectif:"Collecter des étoiles. [["+hiddenId+"|"+hiddenLabel+"]]",principe:"Objectif neutre.",fiche:hiddenId,exemple:{titre:"Exemple",texte:"Exemple neutre",fiche:fixture.fiches[0].id},decision:{question:"Choisir ?",choix:[{texte:"Oui",correct:true,explication:"Oui"},{texte:"Non",correct:false,explication:"Non"}],fiche:fixture.fiches[0].id}};
 await db.rulesGuide.update({where:{gameId:game.id},data:{content:{...fixture,jeu:{...fixture.jeu,introduction:intro},fiches:[hidden,...fixture.fiches]}}});
 for(const mode of ["objectif","materiel"]){await friend.goto(guestHub+"?mode="+mode);await expect(friend.getByRole("heading",{level:1,name:game.name})).toBeVisible();for(const secret of [hiddenId,hiddenTitle,hiddenLabel])expect(await friend.content()).not.toContain(secret);await expect(friend.getByRole("link",{name:/Voir la règle détaillée|Mise en place documentée/})).toHaveCount(0);}
 await friend.goto(guestHub+"?mode=consulter&q=étoiles");await expect(friend.getByRole("heading",{name:"Guide documentaire non qualifié"})).toBeVisible();await expect(friend.getByRole("link",{name:"Lire le guide non qualifié"})).toBeVisible();await expect(friend.getByText("Sources vérifiées")).toHaveCount(0);
 const rsc=await friend.request.get(guestDetail+"?_rsc=r58",{headers:{RSC:"1","Next-Url":guestDetail}});expect(rsc.status()).toBe(200);const payload=await rsc.text();for(const secret of [canary,metaCanary,"98765","priceCents","storageLocation","passwordHash"])expect(payload).not.toContain(secret);
 await friend.goto("/settings");await expect(friend).toHaveURL(/\/login/);expect((await friend.request.get("/api/export")).status()).toBe(401);expect((await guest.cookies()).some(c=>c.name.includes("authjs.session-token"))).toBe(false);
 await db.user.update({where:{id:owner.id},data:{workspaceGuestCode:null}});for(const route of [base,guestDetail,guestHub,base+"/griotte"]){await friend.goto(route);await expect(friend.getByRole("heading",{name:"Ludothèque introuvable"})).toBeVisible();}
 expect(await db.personalGameNote.findUnique({where:{gameId:game.id}})).toMatchObject({rating:8.5,comment,priceCents:98765});expect((await db.game.findUniqueOrThrow({where:{id:game.id}})).storageLocation).toBe(canary);
 }finally{
 await guest.close();await db.user.update({where:{id:owner.id},data:{workspaceGuestCode:owner.workspaceGuestCode}});await db.game.deleteMany({where:{id:{in:[game.id,ext.id,...others.map(g=>g.id)]}}});await db.gameType.delete({where:{id:tag.id}});await db.$disconnect();
 }
});
