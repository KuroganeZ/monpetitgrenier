import {chromium,expect,type Page} from "@playwright/test";
import {PrismaClient} from "@prisma/client";
async function click(p:Page,name:string){await p.getByRole("button",{name,exact:true}).click();}
async function integer(p:Page,label:string,value:string){await p.getByLabel(label,{exact:true}).fill(value);await click(p,"Valider");}
async function main(){
  if(process.env.MPG_GRIOTTE_H13_DB_TEST!=="1"||!process.env.CHROMIUM_PATH||process.env.DATABASE_URL!==process.env.E2E_DATABASE_URL)throw Error("Dedicated H15 browser only");
  const db=new PrismaClient();
  const game=await db.game.findUniqueOrThrow({where:{bggId:246900}});
  const before=await db.play.count();
  const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage"]});
  try{
    const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:"block"});const p=await ctx.newPage();p.setDefaultTimeout(20_000);
    const base="http://127.0.0.1:3109";
    await p.goto(base+"/login");await p.getByLabel("Email").fill("e2e@example.com");await p.getByLabel("Mot de passe").fill("e2e-password-123");await click(p,"Se connecter");await p.waitForURL(u=>!u.pathname.startsWith("/login"),{timeout:40_000});
    await p.goto(base+`/parties/en-cours?jeu=${game.id}`);
    const inputs=p.getByLabel("Prénom du joueur",{exact:true});
    await expect(inputs.first()).toBeVisible();
    for(let i=await inputs.count();i>2;i--)await p.getByRole("button",{name:/^Retirer /}).last().click();
    if(await inputs.count()===1)await click(p,"Ajouter un joueur");
    await inputs.nth(0).fill("H15 Navigateur A");await inputs.nth(1).fill("H15 Navigateur B");
    await click(p,"C'est parti");
    await p.getByRole("button",{name:"Arbitrer cette partie avec Griotte"}).click();
    await expect(p.getByText("Partie liée : "+game.name,{exact:true})).toBeVisible();
    const partyId=new URL(p.url()).searchParams.get("party")!;
    expect(partyId).toBeTruthy();
    expect(await db.play.count()).toBe(before);
    const local=await p.evaluate(id=>JSON.parse(localStorage.getItem("mpg:partie-en-cours:"+id)??"{}").griottePartyId,game.id);
    expect(local).toBe(partyId);
    await click(p,"Commencer · édition confirmée");await click(p,"Oui");await click(p,"4");await expect(p.getByRole("heading",{name:"Bonus de l’attaquant"})).toBeVisible();await integer(p,"Total des bonus","3");await expect(p.getByRole("heading",{name:"Bonus du défenseur"})).toBeVisible();await integer(p,"Total des bonus","1");await click(p,"Confirmer et obtenir la réponse");
    await expect(p.getByText("Ce dé touche la cible.",{exact:true})).toBeVisible();
    const caseUrl=p.url(),caseId=new URL(caseUrl).searchParams.get("case");
    await p.screenshot({path:".h15-test/linked-eclipse.png",fullPage:true});
    await click(p,"Quitter cette situation");
    await expect(p.getByRole("link",{name:/Tour 1 · H15 Navigateur A · événement 1 · dé 1 · Reprendre/})).toBeVisible();
    await click(p,"Commencer · édition confirmée");
    await expect(p.getByText("Ce dé touche la cible.",{exact:true})).toBeVisible();
    expect(new URL(p.url()).searchParams.get("case")).toBe(caseId);
    await click(p,"Résultat du dé : 4");await click(p,"3");await expect(p.getByRole("heading",{name:"Bonus de l’attaquant"})).toBeVisible();await integer(p,"Total des bonus","3");await expect(p.getByRole("heading",{name:"Bonus du défenseur"})).toBeVisible();await integer(p,"Total des bonus","1");await click(p,"Confirmer et obtenir la réponse");
    await expect(p.getByText("Ce dé rate la cible.",{exact:true})).toBeVisible();
    const second=await p.context().newPage();await second.goto(p.url());
    await expect(second.getByText("Ce dé rate la cible.",{exact:true})).toBeVisible();
    await p.bringToFront();await click(p,"Marquer ce dé comme résolu");
    await expect(p.getByRole("heading",{name:"Dé résolu"})).toBeVisible();
    await second.bringToFront();await second.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await expect(second.getByRole("heading",{name:"Dé résolu"})).toBeVisible();
    await second.close();await p.bringToFront();
    await click(p,"Nouvelle situation");
    await p.getByRole("link",{name:/Tour 1 · H15 Navigateur A · événement 1 · dé 1 · Clôturé/}).click();
    await expect(p.getByRole("heading",{name:"Dé résolu"})).toBeVisible();
    await p.getByRole("link",{name:"← Reprendre la partie"}).click();
    await expect(p.getByRole("button",{name:"Terminer la partie"})).toBeVisible();
    await click(p,"Terminer la partie");
    await expect(p.getByRole("heading",{name:"Vérifier le résultat"})).toBeVisible();
    await click(p,"Enregistrer");
    await expect(p.getByText(/Partie enregistrée/)).toBeVisible({timeout:25_000});
    const saved=await db.griotteParty.findUniqueOrThrow({where:{id:partyId}});
    expect(saved.closedAt).not.toBeNull();expect(saved.playId).toBeTruthy();expect(saved.closeReason).toBe("saved");
    expect(await db.play.count()).toBe(before+1);
    expect(await db.griottePhysicalEvent.count({where:{partyId}})).toBe(1);
    await p.goto(caseUrl);await expect(p.getByRole("heading",{name:"Page introuvable"})).toBeVisible();
    console.log("PASS actual MPG live form: local draft → server party, physical die re-open/correction/closure, second tab refresh on focus, resume live draft, save real Play once and invalidate case after closure");
  }finally{await b.close();await db.$disconnect();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
