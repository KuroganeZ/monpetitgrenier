/** Synthetic isolated loopback only. No private source content emitted. */
import assert from "node:assert/strict";
import { readFile,writeFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import { chromium,expect,type Page } from "@playwright/test";
const env=process.env;
if(env.MPG_R46_RECIPE!=="1"||!env.DATABASE_URL?.includes("r44-test-only@127.0.0.1:55496/")||env.DATABASE_URL!==env.E2E_DATABASE_URL||!env.CHROMIUM_PATH||!env.RULEBOOKS_DIR)throw Error("Dedicated R46 recipe only");
const db=new PrismaClient();
const base="http://127.0.0.1:31426";
const click=(p:Page,name:string)=>p.getByRole("button",{name,exact:true}).click();
async function main(){
 const browser=await chromium.launch({executablePath:env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage"]});
 const p=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:"block"});p.setDefaultTimeout(25000);
 let checks=0;const pass=(s:string)=>{checks++;console.log("PASS",s);};
 const errors:string[]=[];p.on("pageerror",e=>errors.push(e.message));
 async function login(page:Page,email:string){
  await page.goto(base+"/login");await page.getByLabel("Email").fill(email);await page.getByLabel("Mot de passe").fill("r44-fixture-only");await click(page,"Se connecter");await page.waitForURL(u=>!u.pathname.startsWith("/login"),{timeout:40000});
 }
 async function start(name:string){
  await p.goto(base+"/griotte/arbitrer");await click(p,"R44 Root");await click(p,name);
  await click(p,"Commencer · édition confirmée");await expect(p).toHaveURL(/\?case=/);return new URL(p.url()).searchParams.get("case")!;
 }
 async function input(label:string,value:string){await p.getByLabel(label,{exact:true}).fill(value);await click(p,"Valider");}
 const select=(label:string)=>click(p,label);
 const confirm=()=>click(p,"Confirmer et obtenir la réponse");
 const journal=await db.play.count();
 try{
  await login(p,"r44-owner@example.test");
  const out=await start("Parias et Âmes perdues");
  await select("Non");await select("Définir les Parias");await select("Oui");await select("Oui");await select("Âmes perdues");await select("Lapin");await select("Oui");await input("Renards","4");await input("Lapins","2");await input("Souris","1");await confirm();
  await expect(p.getByText("Parias : Renard · face Parias.")).toBeVisible();await expect(p.getByText(/§ 10.2.6, § 10.4.1/)).toBeVisible();pass("Parias unique majority, exact proof");
  await p.reload();await expect(p.getByText("Parias : Renard · face Parias.")).toBeVisible();pass("Parias reload");
  await select("Renards : 4");await input("Renards","2");await input("Lapins","2");await input("Souris","1");await confirm();
  await expect(p.getByText("Parias : Lapin · face Haïs.")).toBeVisible();pass("Rewind drops downstream receipt, tie keeps previous");
  const row=await db.griotteCase.findUniqueOrThrow({where:{id:out}});assert.match(row.ruleVersion,/^root-outcast-r46@[0-9a-f]{64}$/);pass("Authority pinned to persisted rule version");
  const pdf=env.RULEBOOKS_DIR+"/r44-root.pdf",original=await readFile(pdf);
  try{
   const corrupt=Buffer.from(original);corrupt[0]^=1;await writeFile(pdf,corrupt);
   const response=await p.reload();await expect(p.getByRole("heading",{name:"Page introuvable"})).toBeVisible();await expect(p.getByText("Parias : Lapin · face Haïs.")).toHaveCount(0);console.log("P10 HTTP",response?.status(),"rendered not-found");pass("P10 changed source invalidates existing case");
  }finally{await writeFile(pdf,original);}
  await p.goto(base+"/griotte/arbitrer?case="+out);await expect(p.getByText("Parias : Lapin · face Haïs.")).toBeVisible();await select("Clôturer la vérification");await expect(p.getByText("Vérification clôturée",{exact:true})).toBeVisible();pass("Close creates no additional verdict");
  await start("Comment obtenir ou récupérer des Acolytes ?");
  await select("Non");await select("Sacrifice");await select("Oui");await select("Oui");await select("Oui");await select("En main");await select("Oiseau");await select("Oui");await input("Guerriers en réserve","3");await confirm();
  await expect(p.getByText(/Tu peux révéler cette carte Oiseau/)).toBeVisible();await p.reload();await expect(p.getByText(/Tu peux révéler cette carte Oiseau/)).toBeVisible();pass("Sacrifice prospective and reload");
  await select("Première utilisation ce Jour ? : Oui");await select("Non");await input("Guerriers en réserve","3");await confirm();await expect(p.getByText(/La même carte ne peut pas/)).toBeVisible();await select("Clôturer sans verdict");await expect(p.getByText("Vérification clôturée",{exact:true})).toBeVisible();pass("Contradiction refused and safely closed");
  await start("Comment obtenir ou récupérer des Acolytes ?");
  await select("Non");await select("Vengeance");await select("Oui");await select("Oui");await select("Oui");await select("Oui");await select("Défenseur");await select("Culte");await select("Guerrier");await select("Oui");await input("Guerriers du Culte retirés","3");await confirm();
  await expect(p.getByText("Ces 3 guerriers du Culte vont dans la case Acolytes, pas dans sa réserve.")).toBeVisible();pass("Vengeance counted one physical batch without duplicate");
  await start("Quel ministre perd le Duché ?");
  await select("Non");for(let i=0;i<4;i++)await select("Oui");
  await input("Bâtiments du Duché retirés","2");await select("Oui");await input("Ministres ralliés","3");await select("Seigneur");await select("Seigneur");await select("Noble");await select("Oui");await input("Cartes en main du Duché","3");await confirm();
  await expect(p.getByText(/choisis parmi les ministres de rang Seigneur/)).toBeVisible();await expect(p.getByText(/Un seul déclenchement pour ce lot/)).toBeVisible();await expect(p.getByText(/Si une carte est défaussée, elle va aux Âmes perdues/)).toBeVisible();pass("Price simultaneous batch, highest tied only, discard routing");
  await p.reload();await expect(p.getByText(/choisis parmi les ministres de rang Seigneur/)).toBeVisible();pass("Price reload");
  const foreign=await browser.newPage();await login(foreign,"r44-other@example.test");await foreign.goto(base+"/griotte/arbitrer");await click(foreign,"R44 Root");await expect(foreign.getByRole("button",{name:"Parias et Âmes perdues",exact:true})).toHaveCount(0);
  await foreign.goto(base+"/griotte/arbitrer?case="+out);await expect(foreign.getByRole("heading",{name:"Page introuvable"})).toBeVisible();pass("Foreign owner no menu nor existing decision");
  assert.equal(await db.play.count(),journal);assert.deepEqual(errors,[]);pass("No journal writes or uncaught browser errors");
  console.log("R46 browser PASS",checks);
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.$disconnect());
