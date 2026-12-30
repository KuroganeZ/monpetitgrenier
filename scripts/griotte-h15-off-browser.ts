import {chromium,expect} from "@playwright/test";
import {PrismaClient} from "@prisma/client";
async function main(){
  if(process.env.MPG_GRIOTTE_H13_DB_TEST!=="1"||!process.env.CHROMIUM_PATH||process.env.DATABASE_URL!==process.env.E2E_DATABASE_URL)throw Error("Dedicated H15 browser only");
  const db=new PrismaClient();
  const g=await db.game.findUniqueOrThrow({where:{bggId:246900}});
  const before=await db.play.count(),partiesBefore=await db.griotteParty.count();
  const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage"]});
  try{
    const p=await b.newPage();p.setDefaultTimeout(20_000);
    await p.goto("http://127.0.0.1:3109/login");await p.getByLabel("Email").fill("e2e@example.com");await p.getByLabel("Mot de passe").fill("e2e-password-123");await p.getByRole("button",{name:"Se connecter"}).click();await p.waitForURL(u=>!u.pathname.startsWith("/login"),{timeout:40_000});
    await p.goto("http://127.0.0.1:3109/griotte");await expect(p.getByRole("link",{name:/Arbitrer une situation/})).toHaveCount(0);
    await p.goto("http://127.0.0.1:3109/griotte/arbitrer");await expect(p.getByRole("heading",{name:"Page introuvable"})).toBeVisible();
    await p.goto("http://127.0.0.1:3109/parties/en-cours?jeu="+g.id);
    const inputs=p.getByLabel("Prénom du joueur",{exact:true});await expect(inputs.first()).toBeVisible();
    for(let i=await inputs.count();i>2;i--)await p.getByRole("button",{name:/^Retirer /}).last().click();
    if(await inputs.count()===1)await p.getByRole("button",{name:"Ajouter un joueur",exact:true}).click();
    await inputs.nth(0).fill("H15 Off A");await inputs.nth(1).fill("H15 Off B");
    await p.getByRole("button",{name:"C'est parti",exact:true}).click();
    await expect(p.getByRole("button",{name:"Terminer la partie"})).toBeVisible();
    await expect(p.getByRole("button",{name:"Arbitrer cette partie avec Griotte"})).toHaveCount(0);
    await p.getByRole("button",{name:"Terminer la partie",exact:true}).click();
    await p.getByRole("button",{name:"Enregistrer",exact:true}).click();
    await expect(p.getByText(/Partie enregistrée/)).toBeVisible({timeout:25_000});
    expect(await db.play.count()).toBe(before+1);expect(await db.griotteParty.count()).toBe(partiesBefore+1);expect(await db.griotteParty.count({where:{linked:false,closeReason:"saved",gameId:g.id}})).toBeGreaterThan(0);
    console.log("PASS H15 flag off: pilot inaccessible and old live score workflow saves a normal Play with universal unlinked draft identity");
  }finally{await b.close();await db.$disconnect();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
