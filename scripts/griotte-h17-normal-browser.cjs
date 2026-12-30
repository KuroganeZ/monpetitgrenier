const assert=require("node:assert/strict"),path=require("node:path");
const {chromium,expect}=require(path.join(process.cwd(),"node_modules/@playwright/test"));
const {PrismaClient}=require(path.join(process.cwd(),"node_modules/@prisma/client"));
async function main(){
  if(process.env.MPG_H17_AUDIT!=="1"||!process.env.DATABASE_URL.includes("h17-audit-only@127.0.0.1:55461"))throw Error("Dedicated H17 test DB only");
  const db=new PrismaClient(),game=await db.game.findUniqueOrThrow({where:{bggId:246900}}),before=await db.play.count();
  const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage"]});
  const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:"block"}),base="http://127.0.0.1:3109",live=base+"/parties/en-cours?jeu="+game.id,key="mpg:partie-en-cours:"+game.id;
  const click=(p,name)=>p.getByRole("button",{name,exact:true}).click();
  const draft=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)||"null"),key);
  const started=p=>expect(p.getByRole("button",{name:"Terminer la partie",exact:true})).toBeVisible();
  async function save(p){await click(p,"Terminer la partie");await expect(p.getByRole("heading",{name:"Vérifier le résultat"})).toBeVisible();await click(p,"Enregistrer");await expect(p.getByText(/Partie enregistrée|Erreur lors de l'enregistrement|Cette partie est déjà enregistrée|Cette partie a été abandonnée/).first()).toBeVisible({timeout:25_000});return await p.getByText(/Partie enregistrée/).isVisible();}
  try{
    const a=await ctx.newPage();await a.goto(base+"/login");await a.getByLabel("Email").fill("e2e@example.com");await a.getByLabel("Mot de passe").fill("e2e-password-123");await click(a,"Se connecter");await a.waitForURL(u=>!u.pathname.startsWith("/login"),{timeout:40_000});
    await a.goto(live);
    const inputs=a.getByLabel("Prénom du joueur",{exact:true});await expect(inputs.first()).toBeVisible();
    for(let i=await inputs.count();i>2;i--)await a.getByRole("button",{name:/^Retirer /}).last().click();
    if(await inputs.count()===1)await click(a,"Ajouter un joueur");
    await inputs.nth(0).fill("H17 Normal A");await inputs.nth(1).fill("H17 Normal B");await click(a,"C'est parti");await started(a);await expect.poll(async()=>!!(await draft(a))?.liveDraftId).toBe(true);
    const initial=await draft(a);
    // Simulate an actual pre-H17 browser draft on upgrade; no arbitration ID.
    await a.evaluate(k=>{const d=JSON.parse(localStorage.getItem(k));delete d.liveDraftId;delete d.griottePartyId;localStorage.setItem(k,JSON.stringify(d));},key);
    await a.reload();await click(a,"Reprendre");await started(a);
    const migrated=await draft(a);assert.ok(migrated.liveDraftId);assert.notEqual(migrated.liveDraftId,initial.liveDraftId);assert.equal(migrated.startedAt,initial.startedAt);
    const old=await ctx.newPage();await old.goto(live+"&reprendre=1");await started(old);assert.equal((await draft(old)).liveDraftId,migrated.liveDraftId);
    // Save first, then modify stale copy. Its attempted write must not recreate local draft.
    assert.equal(await save(a),true);assert.equal(await db.play.count(),before+1);
    assert.equal(await draft(old),null);
    await old.getByLabel("Ajouter 1 à H17 Normal A").click();await old.waitForTimeout(100);
    assert.equal(await draft(old),null);assert.equal(await save(old),false);assert.equal(await db.play.count(),before+1);
    // On the original podium a rematch must carry another ID.
    await a.getByRole("button",{name:/Revanche/}).click();await started(a);await expect.poll(async()=>!!(await draft(a))?.liveDraftId).toBe(true);
    const rematch=await draft(a);assert.notEqual(rematch.liveDraftId,migrated.liveDraftId);
    const c=await ctx.newPage();await c.goto(live);await click(c,"Recommencer");
    await expect(c.getByRole("button",{name:"C'est parti",exact:true})).toBeEnabled();
    const abandoned=await db.griotteParty.findUniqueOrThrow({where:{id:rematch.liveDraftId}});assert.equal(abandoned.closeReason,"abandoned");
    assert.equal(await save(a),false);assert.equal(await db.play.count(),before+1);
    console.log("PASS legacy draft adoption, normal stale tab rejection, no resurrected draft, distinct rematch UUID, durable abandon, no duplicate");
  }finally{await ctx.close();await b.close();await db.$disconnect();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
