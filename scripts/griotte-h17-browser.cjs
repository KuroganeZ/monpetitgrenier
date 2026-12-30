const assert=require("node:assert/strict");
const path=require("node:path");
const { chromium,expect }=require(path.join(process.cwd(),"node_modules/@playwright/test"));
const { PrismaClient }=require(path.join(process.cwd(),"node_modules/@prisma/client"));
async function main(){
  if(process.env.MPG_H17_AUDIT!=="1"||!process.env.DATABASE_URL.includes("h17-audit-only@127.0.0.1:55461"))throw Error("Dedicated audit DB only");
  const db=new PrismaClient();
  const g=await db.game.findUniqueOrThrow({where:{bggId:246900}});
  const before=await db.play.count();
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage"]});
  const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"block"});
  const base="http://127.0.0.1:3109",live=base+`/parties/en-cours?jeu=${g.id}`,resume=live+"&reprendre=1";
  async function click(p,name){await p.getByRole("button",{name,exact:true}).click();}
  async function finish(p){await click(p,"Terminer la partie");await expect(p.getByRole("heading",{name:"Vérifier le résultat"})).toBeVisible();await click(p,"Enregistrer");const podium=p.getByText(/Partie enregistrée/);const error=p.getByText(/Erreur lors de l'enregistrement|Cette partie est déjà enregistrée|Cette partie a été abandonnée|Enregistrement incertain|Partie liée/);try{await expect(podium.or(error).first()).toBeVisible({timeout:25_000});}catch{}return await podium.isVisible();}
  try{
    const a=await ctx.newPage();a.setDefaultTimeout(20_000);
    await a.goto(base+"/login");await a.getByLabel("Email").fill("e2e@example.com");await a.getByLabel("Mot de passe").fill("e2e-password-123");await click(a,"Se connecter");await a.waitForURL(u=>!u.pathname.startsWith("/login"),{timeout:40_000});
    await a.goto(live);
    const inputs=a.getByLabel("Prénom du joueur",{exact:true});await expect(inputs.first()).toBeVisible();
    for(let i=await inputs.count();i>2;i--)await a.getByRole("button",{name:/^Retirer /}).last().click();
    if(await inputs.count()===1)await click(a,"Ajouter un joueur");
    await inputs.nth(0).fill("H16 Audit A");await inputs.nth(1).fill("H16 Audit B");await click(a,"C'est parti");
    await expect(a.getByRole("button",{name:"Terminer la partie"})).toBeVisible();
    const local=await a.evaluate(id=>JSON.parse(localStorage.getItem("mpg:partie-en-cours:"+id)||"{}"),g.id);
    assert.ok(local.startedAt);assert.ok(local.liveDraftId);assert.equal(local.griottePartyId,undefined);
    const b=await ctx.newPage();b.setDefaultTimeout(20_000);await b.goto(resume);await expect(b.getByRole("button",{name:"Terminer la partie"})).toBeVisible();
    await a.bringToFront();await click(a,"Arbitrer cette partie avec Griotte");await expect(a.getByText("Partie liée : "+g.name,{exact:true})).toBeVisible();
    const partyId=new URL(a.url()).searchParams.get("party");assert.ok(partyId);
    const linked=await a.evaluate(id=>JSON.parse(localStorage.getItem("mpg:partie-en-cours:"+id)||"{}"),g.id);assert.equal(linked.griottePartyId,partyId);assert.equal(linked.liveDraftId,local.liveDraftId);assert.equal(partyId,local.liveDraftId);assert.equal(linked.startedAt,local.startedAt);
    const c=await ctx.newPage();c.setDefaultTimeout(20_000);await c.goto(resume);await expect(c.getByRole("button",{name:"Terminer la partie"})).toBeVisible();
    console.log("One same draft: tab A linked after B resumed; C resumed after link.");
    await b.bringToFront();const bSaved=await finish(b);
    const afterB=await db.play.count(),partyB=await db.griotteParty.findUniqueOrThrow({where:{id:partyId}});
    await c.bringToFront();const cSaved=await finish(c);
    const afterC=await db.play.count(),closed=await db.griotteParty.findUniqueOrThrow({where:{id:partyId}});
    const duplicates=await db.play.findMany({where:{gameId:g.id,playedAt:new Date(local.startedAt)},select:{id:true,playedAt:true,playersCount:true,scores:{select:{player:{select:{name:true}}}}}});
    const sameRoster=duplicates.length>0&&duplicates.every(p=>p.scores.map(s=>s.player.name).sort().join("|")==="H16 Audit A|H16 Audit B");
    const result={candidate:"H17",before,bSaved,cSaved,afterB,afterC,registryActiveAfterB:!partyB.closedAt,registrySavedAfterC:closed.closeReason==="saved",sameGameSameStartedAtRows:duplicates.length,sameRoster,distinctIds:new Set(duplicates.map(d=>d.id)).size,expected:"one historical Play at most",status:duplicates.length>1&&sameRoster?"FAIL_DUPLICATE":"PASS_OR_NO_DUPLICATE"};
    console.log(JSON.stringify(result,null,2));
    require("node:fs").writeFileSync("../h17-stale-live-tabs-result.json",JSON.stringify(result,null,2));
    assert.equal(bSaved,true);assert.equal(afterB,before+1);assert.equal(afterC,before+1);assert.equal(partyB.closeReason,"saved");assert.equal(closed.playId,duplicates[0].id);assert.equal(duplicates.length,1);assert.equal(sameRoster,true);
  }finally{await ctx.close();await browser.close();await db.$disconnect();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
