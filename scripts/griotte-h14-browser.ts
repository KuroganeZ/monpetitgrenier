import { chromium,expect,type Page } from "@playwright/test";
async function click(p:Page,name:string){await p.getByRole("button",{name,exact:true}).click();}
async function integer(p:Page,label:string,value:string){await p.getByLabel(label,{exact:true}).fill(value);await click(p,"Valider");}
async function main(){
  if(process.env.MPG_GRIOTTE_H13_DB_TEST!=="1"||!process.env.CHROMIUM_PATH)throw Error("Dedicated H14 browser only");
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage"]});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:"block"});p.setDefaultTimeout(15_000);const base="http://127.0.0.1:3109";
    const errors:string[]=[];p.on("pageerror",e=>errors.push(e.message));
    await p.goto(base+"/login");await p.getByLabel("Email").fill("e2e@example.com");await p.getByLabel("Mot de passe").fill("e2e-password-123");await click(p,"Se connecter");await p.waitForURL(u=>!u.pathname.startsWith("/login"),{timeout:40_000});
    await p.goto(base+"/griotte");await p.getByRole("link",{name:/Arbitrer une situation/}).click();
    await click(p,"E2E Root");await click(p,"Commencer · édition confirmée");
    await integer(p,"Nombre de joueurs","4");
    await click(p,"Oui");await click(p,"Oui");await click(p,"Joueur 2");await click(p,"Non");
    await click(p,"Score disponible");await integer(p,"Points du joueur 2","1");
    await click(p,"Score disponible");await integer(p,"Points du joueur 3","2");
    await click(p,"Score disponible");await integer(p,"Points du joueur 4","3");
    await click(p,"Confirmer et obtenir la réponse");
    await expect(p.getByText(/Cette cible est éligible comme partenaire de coalition/)).toBeVisible();
    await expect(p.getByText(/La Loi de Root VF, 3 août 2023, p. 8/)).toBeVisible();
    await p.evaluate(()=>window.scrollTo(0,0));
    const nav=await p.getByRole("navigation",{name:"Parcours"}).evaluate(el=>({height:el.getBoundingClientRect().height,scroll:el.scrollWidth,width:el.clientWidth}));
    expect(nav.height).toBeLessThan(90);expect(nav.scroll).toBeGreaterThan(nav.width);
    expect((await p.getByText(/Cette cible est éligible/).boundingBox())!.y).toBeLessThan(650);
    await p.screenshot({path:".h14-test/root-mobile.png",fullPage:true});
    await p.setViewportSize({width:1440,height:900});
    expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
    await p.screenshot({path:".h14-test/root-desktop.png",fullPage:true});
    await p.setViewportSize({width:390,height:844});
    await p.reload();await expect(p.getByText(/Cette cible est éligible/)).toBeVisible();
    await click(p,"Points du joueur 2 : 1");
    await expect(p.getByRole("button",{name:"Points du joueur 3 : 2"})).toHaveCount(0);
    await integer(p,"Points du joueur 2","3");await click(p,"Score disponible");await integer(p,"Points du joueur 3","2");await click(p,"Score disponible");await integer(p,"Points du joueur 4","3");
    await click(p,"Confirmer et obtenir la réponse");await expect(p.getByText(/Un autre joueur a moins de points/)).toBeVisible();
    await click(p,"Clôturer la vérification");await expect(p.getByRole("heading",{name:"Vérification clôturée"})).toBeVisible();
    await click(p,"Nouvelle situation");await click(p,"E2E Eternal Decks");await click(p,"Commencer · édition confirmée");
    await click(p,"Oui");await click(p,"Oui");await click(p,"Oui");await integer(p,"Cartes avant la recette","2");await click(p,"Oui");
    await click(p,"Bicolore : Rouge / Bleu");await click(p,"Rouge");
    await click(p,"Monochrome : Rouge");await click(p,"Monochrome : Rouge");await click(p,"Non");await click(p,"Oui");await click(p,"Oui");await click(p,"Non");
    // No Rare information => no categorical verdict.
    await click(p,"Je ne sais pas");await expect(p.getByText(/La Rivière atteint au moins cinq cartes/)).toBeVisible();await click(p,"Je ne peux pas le confirmer");
    await click(p,"Confirmer et obtenir la réponse");await expect(p.getByText(/Confirme la disponibilité d’une carte Rare/)).toBeVisible();await expect(p.getByRole("button",{name:"Clôturer cette vérification"})).toHaveCount(0);
    await click(p,"Carte Rare disponible : Je ne sais pas");await click(p,"Oui");await click(p,"Confirmer et obtenir la réponse");
    await expect(p.getByText(/Le joyau peut être offert à cet Éternel/)).toBeVisible();await expect(p.getByText(/Rivière : 2 \+ 3 = 5 cartes/)).toBeVisible();
    await expect(p.getByText(/Livret 1 Règles VF, p. 10, 12–13/)).toBeVisible();
    await p.screenshot({path:".h14-test/eternal-mobile.png",fullPage:true});
    await click(p,"Clôturer cette vérification");await expect(p.getByRole("heading",{name:"Vérification terminée"})).toBeVisible();
    await p.reload();await expect(p.getByRole("heading",{name:"Vérification terminée"})).toBeVisible();
    expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);expect(errors).toEqual([]);
    console.log("PASS actual H14 mobile: owner, selection, Root complete/rewind/denial/closure, Eternal bicolor/overflow unknown/clarify/reobserve/closure/reload, compact breadcrumb and desktop width, no overflow/errors");
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
