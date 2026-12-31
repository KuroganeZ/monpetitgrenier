/** R45 transport test ONLY. The reviewed statuses below are explicitly
 * fictitious test authority, never a semantic review or a production pack.
 * Run after the isolated R44 seed/recipe on the same disposable database. */
import assert from "node:assert/strict";
import { mkdir,readFile,writeFile,symlink,unlink } from "node:fs/promises";
import path from "node:path";
import { PrismaClient, Prisma } from "@prisma/client";
import { chromium,expect,type Page } from "@playwright/test";
import { CONSULTATION_REGISTRY,canonicalGuideSha } from "@/lib/griotte/consultation-pin";
import { legacyProjectionSha, qualificationPackSchema, type QualificationPack } from "@/lib/griotte/qualification-pack";
import { rulesGuideSchema, type RulesGuide } from "@/lib/validation/rules-guide";
import { consultationOperatorSchema } from "@/lib/validation/griotte-consultation";

const dbUrl=process.env.DATABASE_URL;
if(process.env.MPG_R45_RECIPE!=="1"||!dbUrl||dbUrl!==process.env.E2E_DATABASE_URL||
   !dbUrl.includes("r44-test-only@127.0.0.1:55496/")||!process.env.R45_CANDIDATE_ROOT_GUIDE||
   !process.env.MPG_GRIOTTE_QUALIFICATION_PACKS_DIR||!process.env.MPG_GRIOTTE_CONSULTATION_MANIFEST||!process.env.CHROMIUM_PATH)
  throw Error("Dedicated R45 loopback fixture only");
const db=new PrismaClient();
const base="http://127.0.0.1:31426",pin=CONSULTATION_REGISTRY.root;
const packDir=process.env.MPG_GRIOTTE_QUALIFICATION_PACKS_DIR;
const manifestPath=process.env.MPG_GRIOTTE_CONSULTATION_MANIFEST;
for(const f of [packDir,manifestPath]){
  const rel=path.relative(path.resolve(".."),path.resolve(f));if(rel.startsWith("..")||path.isAbsolute(rel))throw Error("Recipe paths must remain in workspace");
}
const legacySha="dc2eb61ef65e5c6674a518f0d67695973822d11383b372c3c4c791713d535163";
const candidateSha="6c1011dbbefb360d95925c4f051a90bff2b89cfae70f85a2f9615ee4d756620d";
const setups=["alliance","compagnie","duche","corvides","cents","gardiens"] as const;
const legacySetups=["marquise-mise-en-place","canopee-mise-en-place","culte-mise-en-place"];
const partialSetups=new Set(["duche-mise-en-place","cents-mise-en-place","gardiens-mise-en-place"]);
const fakeReview={status:"reviewed" as const,reviewSha:canonicalGuideSha("SYNTHETIC ONLY review R45"),devSha:canonicalGuideSha("SYNTHETIC ONLY dev R45"),holdoutSha:canonicalGuideSha("SYNTHETIC ONLY holdout R45")};
type Card=QualificationPack["cards"][number];
const click=(p:Page,name:string)=>p.getByRole("button",{name,exact:true}).click();
function pack(guide:RulesGuide,withSynthetic=false,normative=false):QualificationPack{
 const cards:Card[]=[],anchors:QualificationPack["anchors"]=[],context:QualificationPack["context"]=[{key:"setup-method",kind:"enum",values:["standard","cards"]}];
 const factions=guide.categories.filter(c=>c.faction).map(c=>({id:c.id,module:c.module??"base"}));
 const addBool=(key:string)=>{if(!context.some(c=>c.key===key))context.push({key,kind:"boolean"});};
 const pending=(id:string)=>{if(cards.some(c=>c.id===id))return;const f=guide.fiches.find(c=>c.id===id)!;const cat=guide.categories.find(c=>c.id===f.cat)!;
   cards.push({id,theme:f.cat,module:cat.module??"base",...(cat.faction?{faction:cat.id}:{}),review:{status:"pending"},anchors:[],fragments:[],requires:[],links:[]});};
 const add=(id:string,requires:Card["requires"],links:Card["links"])=>{
   const f=guide.fiches.find(c=>c.id===id)!,cat=guide.categories.find(c=>c.id===f.cat)!;const refIds=f.refs.map((r,i)=>{
     const ref=id+"-ref-"+(i+1);anchors.push({id:ref,sourceId:r.doc,section:r.section,pages:r.pages!,precision:"atomic"});return ref;
   });
   cards.push({id,theme:f.cat,module:cat.module??"base",...(cat.faction?{faction:cat.id}:{}),review:fakeReview,anchors:refIds,requires,links,
     fragments:(["essentiel","detail"] as const).flatMap(level=>f[level].map((b,index)=>({level,index,sha256:canonicalGuideSha(b),anchors:refIds})).filter(x=>!(partialSetups.has(id)&&x.level==="essentiel"&&x.index===0)))});
 };
 for(const faction of setups){
   const f=guide.fiches.find(c=>c.id===faction+"-mise-en-place")!,cat=guide.categories.find(c=>c.id===f.cat)!;
   const requires:Card["requires"]=[{key:"faction:"+faction,values:[true]},{key:"setup-method",values:["standard"]}];
   addBool("faction:"+faction);if(cat.module&&cat.module!=="base"){addBool("module:"+cat.module);requires.unshift({key:"module:"+cat.module,values:[true]});}
   add(f.id,requires,f.liens.map(target=>({target,kind:"navigation"})));
   f.liens.forEach(pending);
 }
 if(withSynthetic){
   add("r45-fiction-navigation",[],[{target:"r45-fiction-unreviewed",kind:normative?"normative":"navigation"}]);
   pending("r45-fiction-unreviewed");
 }
 const p:QualificationPack={format:"qualification-v1",edition:pin.edition,guideId:pin.guideId,gameBggId:pin.bggId,guideSha:canonicalGuideSha(guide),
   sources:[{id:pin.sourceId,sha256:pin.sourceSha,title:pin.sourceTitle,printedPages:pin.pages,physicalPages:pin.pages,offset:0}],
   context,globalRequires:[],modules:guide.modules.map(m=>m.id),factions,anchors,cards};
 return qualificationPackSchema.parse(p);
}
async function main(){
 const root=await db.game.findUniqueOrThrow({where:{bggId:pin.bggId}});
 const oldRow=await db.rulesGuide.findUniqueOrThrow({where:{gameId:root.id}});
 const beforeManifest=await readFile(manifestPath,"utf8");
 const manifest=consultationOperatorSchema.parse(JSON.parse(beforeManifest));
 assert.ok("guides" in manifest);const envelope=manifest;
 const index=envelope.guides.findIndex(g=>g.edition===pin.edition);assert.ok(index>=0);
 const oldRoot=envelope.guides[index],oldGuide=rulesGuideSchema.parse(oldRow.content);
 assert.equal(canonicalGuideSha(oldGuide),pin.guideSha);
 const raw=JSON.parse(await readFile(process.env.R45_CANDIDATE_ROOT_GUIDE!,"utf8"));
 const candidate=rulesGuideSchema.parse(raw);assert.equal(canonicalGuideSha(candidate),candidateSha);assert.equal(legacyProjectionSha(pin,candidate),legacySha);
 await mkdir(packDir,{recursive:true});
 const filename="r45-synthetic.json",packPath=path.join(packDir,filename);
 // Write only to the isolated operator manifest and local fixture pack.
 async function install(g:RulesGuide,p:QualificationPack,q?:Partial<NonNullable<typeof oldRoot.qualification>>){
   await db.rulesGuide.update({where:{gameId:root.id},data:{content:g as Prisma.InputJsonValue}});
   const packSha=canonicalGuideSha(p);await writeFile(packPath,JSON.stringify(p));
   const entry={...oldRoot,guideSha:canonicalGuideSha(g),qualification:{packFile:filename,packSha,legacyCompatibilitySha:legacySha,...q}};
   envelope.guides[index]=entry;await writeFile(manifestPath,JSON.stringify(envelope));return entry;
 }
 async function mutateManifest(q:Partial<NonNullable<typeof oldRoot.qualification>>){
   envelope.guides[index]={...envelope.guides[index],qualification:{...envelope.guides[index].qualification!,...q}};
   await writeFile(manifestPath,JSON.stringify(envelope));
 }
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage"]});
 let checks=0;const passed=()=>checks++;
 const p=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:"block"});p.setDefaultTimeout(20_000);
 const errors:string[]=[];p.on("pageerror",e=>errors.push(e.message));
 async function login(page:Page,email:string){
  await page.goto(base+"/login");await page.getByLabel("Email").fill(email);await page.getByLabel("Mot de passe").fill("r44-fixture-only");await click(page,"Se connecter");await page.waitForURL(u=>!u.pathname.startsWith("/login"),{timeout:40_000});
 }
 async function api(page:Page,body:unknown){
  const ans=await page.request.post(base+"/api/griotte/consulter",{data:body});assert.match(ans.headers()["cache-control"],/private, no-store/);
  return {code:ans.status(),body:await ans.json()};
 }
 const descriptor=async(page=p)=>(await api(page,{op:"descriptor",game:"root"}));
 const article=(desc:unknown,id:string,facts:unknown)=>api(p,{op:"article",descriptor:desc,id,facts});
 const denied=async()=>{const r=await descriptor();assert.equal(r.code,403);assert.deepEqual(r.body,{status:"blocked"});const eclipse=await api(p,{op:"descriptor",game:"eclipse"});assert.equal(eclipse.body.status,"descriptor");passed();};
 try{
  await login(p,"r44-owner@example.test");const previous=(await descriptor()).body.descriptor;
  assert.equal(previous.packSha,undefined);
  const originalPack=pack(candidate);
  const entry=await install(candidate,originalPack);
  const desc=(await descriptor()).body;assert.equal(desc.status,"descriptor");assert.equal(desc.descriptor.packSha,entry.qualification.packSha);assert.notEqual(desc.descriptor.version,previous.version);
  assert.deepEqual(desc.counts,{qualified:19,total:74});passed();
  assert.equal((await api(p,{op:"home",descriptor:previous,facts:{}})).code,409);passed();
  const legacyFacts={joueurs:4,mode:"alternate","module:riviere":true,"faction:marquise":true,"faction:canopee":true,"faction:culte":true,"setup-method":"standard"};
  for(const ids of Object.values(pin.tranche))for(const id of ids){
    const ans=await article(desc.descriptor,id,legacyFacts);assert.equal(ans.code,200,id);
    const old=oldGuide.fiches.find(f=>f.id===id)!;
    assert.equal(canonicalGuideSha(ans.body.body),canonicalGuideSha({essentiel:old.essentiel,detail:old.detail}),id);
    assert.deepEqual(ans.body.proof.map((r:{section:string;pages:number[]})=>({section:r.section,pages:r.pages})),old.refs.map(r=>({section:r.section,pages:r.pages})));passed();
  }
  for(const id of legacySetups){
    assert.equal((await article(desc.descriptor,id,{...legacyFacts,"setup-method":"cards"})).body.state,"incompatible");passed();
    const missing=await article(desc.descriptor,id,{...legacyFacts,"setup-method":"unknown"});assert.equal(missing.body.state,"inconnu");assert.equal(missing.body.prompt.key,"setup-method");passed();
  }
  for(const faction of setups){
    const id=faction+"-mise-en-place",f=candidate.fiches.find(x=>x.id===id)!,cat=candidate.categories.find(x=>x.id===f.cat)!;
    const complete={["faction:"+faction]:true,...(cat.module&&cat.module!=="base"?{["module:"+cat.module]:true}:{}),"setup-method":"standard"};
    const missing=await article(desc.descriptor,id,{});assert.equal(missing.body.state,"inconnu");assert.equal(missing.body.body,undefined);passed();
    const wrong=await article(desc.descriptor,id,{...complete,"setup-method":"cards"});assert.equal(wrong.body.state,"incompatible");assert.equal(wrong.body.body,undefined);passed();
    const yes=await article(desc.descriptor,id,complete);assert.equal(yes.code,200,id);assert.equal(yes.body.qualification,"v1");assert.equal(canonicalGuideSha(yes.body.body),canonicalGuideSha({essentiel:partialSetups.has(id)?f.essentiel.slice(1):f.essentiel,detail:f.detail}));assert.ok(yes.body.notice);
    assert.ok(yes.body.proof.every((x:{packSha:string;sha256:string})=>x.packSha===entry.qualification.packSha&&x.sha256===pin.sourceSha));passed();
    assert.equal((await api(p,{op:"validate",id,descriptor:desc.descriptor,facts:complete})).body.status,"valid");passed();
    assert.equal((await article(desc.descriptor,id,{...complete,["faction:"+faction]:false})).body.state,"incompatible");passed();
  }
  for(const id of ["alliance-partisans","monuments-mise-en-place","alliance-principe","vagabond-mise-en-place"]){
    const ans=await article(desc.descriptor,id,legacyFacts);assert.deepEqual(ans.body,{status:"blocked"});passed();
  }
  assert.equal((await article(desc.descriptor,"alliance-mise-en-place",{"faction:alliance":true,"setup-method":"standard","faction:alien":true})).code,403);passed();
  await p.goto(base+"/griotte/consulter/fiche/alliance-mise-en-place");
  await expect(p.getByRole("region",{name:"Contexte nécessaire"})).toBeVisible();await click(p,"Oui");await click(p,"Instructions standard");
  await expect(p.locator("[data-guided-article]")).toBeVisible();await expect(p.getByText("19 fiches sur 74",{exact:false})).toBeVisible();
  await click(p,"Voir les sources");await expect(p.locator("[data-consultation-proof]")).toContainText(entry.qualification.packSha);
  await p.reload();await expect(p.locator("[data-guided-article]")).toBeVisible();passed();
  await p.locator('[data-fact="setup-method"]').click();await click(p,"Carte de mise en place");
  await expect(p.locator("[data-guided-article]")).toHaveCount(0);passed();
  // Same H24 arbiters, after the candidate Root import and active v1 overlay.
  const input=async(label:string,value:string)=>{await p.getByLabel(label,{exact:true}).fill(value);await click(p,"Valider");};
  const start=async(name:string)=>{await p.goto(base+"/griotte/arbitrer");await click(p,name);await click(p,"Commencer · édition confirmée");await expect(p).toHaveURL(/\?case=/);};
  await start("R44 Root");
  await input("Nombre de joueurs","4");await click(p,"Oui");await click(p,"Oui");await click(p,"Joueur 2");await click(p,"Non");
  for(const [seat,points] of [[2,1],[3,2],[4,3]]){await click(p,"Score disponible");await input("Points du joueur "+seat,String(points));}
  await click(p,"Confirmer et obtenir la réponse");await expect(p.getByText(/Cette cible est éligible comme partenaire de coalition/)).toBeVisible();
  await p.reload();await expect(p.getByText(/Cette cible est éligible comme partenaire de coalition/)).toBeVisible();
  await click(p,"Points du joueur 2 : 1");await input("Points du joueur 2","3");await click(p,"Score disponible");await input("Points du joueur 3","2");await click(p,"Score disponible");await input("Points du joueur 4","3");
  await click(p,"Confirmer et obtenir la réponse");await expect(p.getByText(/Un autre joueur a moins de points/)).toBeVisible();
  await p.reload();await expect(p.getByText(/Un autre joueur a moins de points/)).toBeVisible();passed();
  await start("R44 Eclipse : Second Dawn");
  await click(p,"Oui");await click(p,"4");await input("Total des bonus","3");await input("Total des bonus","1");
  await click(p,"Confirmer et obtenir la réponse");await expect(p.getByText("Ce dé touche la cible.",{exact:true})).toBeVisible();
  await p.reload();await expect(p.getByText("Ce dé touche la cible.",{exact:true})).toBeVisible();
  await click(p,"Résultat du dé : 4");await click(p,"Blanche (1)");await click(p,"Confirmer et obtenir la réponse");await expect(p.getByText("Ce dé rate la cible.",{exact:true})).toBeVisible();
  await p.reload();await expect(p.getByText("Ce dé rate la cible.",{exact:true})).toBeVisible();passed();
  await start("R44 Eternal Decks");
  await click(p,"Oui");await click(p,"Oui");await click(p,"Oui");await input("Cartes avant la recette","2");await click(p,"Oui");
  await click(p,"Bicolore : Rouge / Bleu");await click(p,"Rouge");
  await click(p,"Monochrome : Rouge");await click(p,"Monochrome : Rouge");await click(p,"Non");await click(p,"Oui");await click(p,"Oui");await click(p,"Non");await click(p,"Oui");
  await click(p,"Confirmer et obtenir la réponse");await expect(p.getByText(/Le joyau peut être offert/)).toBeVisible();
  await p.reload();await expect(p.getByText(/Le joyau peut être offert/)).toBeVisible();
  await click(p,"Carte Rare disponible : Oui");await click(p,"Je ne sais pas");await click(p,"Je ne peux pas le confirmer");
  await click(p,"Confirmer et obtenir la réponse");await expect(p.getByText(/Confirme la disponibilité d’une carte Rare/)).toBeVisible();
  await p.reload();await expect(p.getByText(/Confirme la disponibilité d’une carte Rare/)).toBeVisible();passed();
  // Explicit mode/setup cross-conflict is rejected without producing content.
  const contradictory=await article(desc.descriptor,"alliance-mise-en-place",{mode:"standard","setup-method":"cards","faction:alliance":true});
  assert.equal(contradictory.body.state,"incompatible");assert.ok(contradictory.body.reason);assert.equal(contradictory.body.body,undefined);passed();
  const other=await browser.newPage();await login(other,"r44-other@example.test");assert.equal((await descriptor(other)).code,403);passed();await other.close();
  // Authority mutations: one bad pack must leave the other edition available.
  await mutateManifest({packSha:"0".repeat(64)});await denied();
  await install(candidate,originalPack,{legacyCompatibilitySha:"0".repeat(64)});await denied();
  await install(candidate,{...originalPack,edition:"eclipse-vf-base"});await denied();
  await install(candidate,{...originalPack,sources:[{...originalPack.sources[0],sha256:"0".repeat(64)}]});await denied();
  await install(candidate,{...originalPack,guideSha:"0".repeat(64)});await denied();
  const badFragment=structuredClone(originalPack);badFragment.cards.find(c=>c.id==="alliance-mise-en-place")!.fragments[0].sha256="0".repeat(64);
  await install(candidate,badFragment);await denied();
  await install(candidate,originalPack);
  const stagedPdf=path.join(process.env.RULEBOOKS_DIR!,"r44-root.pdf"),pdf=await readFile(stagedPdf),badPdf=Buffer.from(pdf);badPdf[0]^=1;
  try{await writeFile(stagedPdf,badPdf);await denied();}finally{await writeFile(stagedPdf,pdf);}
  await install(candidate,originalPack);const outside=path.join(path.dirname(packDir),"r45-outside-synthetic.json"),link=path.join(packDir,"r45-link.json");
  await writeFile(outside,JSON.stringify(originalPack));await symlink(outside,link);await mutateManifest({packFile:"r45-link.json"});await denied();await unlink(link);await unlink(outside);
  await install(candidate,originalPack);await writeFile(packPath," ".repeat(2*1024*1024+1));await denied();
  await install(candidate,originalPack);
  // A modified old fiche cannot be repinned just by recomputing the new pack digest.
  const modified=structuredClone(candidate);modified.fiches.find(f=>f.id==="combat")!.titre+=" (synthetic mutation)";
  await install(modified,pack(modified));await denied();
  // Synthetic-only inline link fixture exercises actual UI rendering without
  // attributing a reviewed status to an unreviewed real rule.
  const fiction=rulesGuideSchema.parse({...candidate,categories:[...candidate.categories,{id:"constructor",titre:"RECETTE FICTIVE",module:"base"}],
    fiches:[...candidate.fiches,{id:"r45-fiction-navigation",cat:"constructor",titre:"Navigation fictive",essentiel:[{t:"p",x:"Contenu fictif. [[r45-fiction-unreviewed|Lien fictif]]."}],refs:[{doc:pin.sourceId,section:"EXERCICE FICTIF",pages:[2]}]},
      {id:"r45-fiction-unreviewed",cat:"constructor",titre:"NON QUALIFIÉ",essentiel:[{t:"p",x:"Fiche non vérifiée."}],refs:[{doc:pin.sourceId,section:"EXERCICE FICTIF",pages:[2]}]}]});
  const navPack=pack(fiction,true);await install(fiction,navPack);const navDesc=(await descriptor()).body.descriptor;
  const navArticle=await article(navDesc,"r45-fiction-navigation",{});assert.equal(navArticle.body.status,"article");assert.deepEqual(navArticle.body.titles,{});passed();
  await p.evaluate(()=>sessionStorage.clear());await p.goto(base+"/griotte/consulter/fiche/r45-fiction-navigation");
  await expect(p.locator("[data-guided-article]")).toBeVisible();
  await expect(p.getByText("Lien fictif",{exact:true})).toBeVisible();
  await expect(p.getByRole("link",{name:"Lien fictif"})).toHaveCount(0);passed();
  await install(fiction,pack(fiction,true,true));const normativeDesc=(await descriptor()).body.descriptor;
  assert.notEqual(normativeDesc.version,navDesc.version);
  assert.equal((await article(navDesc,"r45-fiction-navigation",{})).code,409);passed();
  const normative=await article(normativeDesc,"r45-fiction-navigation",{});assert.equal(normative.body.state,"incompatible");assert.equal(normative.body.body,undefined);passed();
  assert.deepEqual(errors,[]);
  console.log("PASS",checks,"R45 transport controls; six setup cards tested under synthetic-only authority, no semantic certification. Legacy setup contradiction refused; navigation inert vs normative withheld; authority revalidated.");
 }finally{
  await browser.close();await db.rulesGuide.update({where:{gameId:root.id},data:{content:oldRow.content as Prisma.InputJsonValue}});
  await writeFile(manifestPath,beforeManifest);await unlink(packPath).catch(()=>undefined);
 }
}
main().catch(e=>{console.error(e instanceof Error?e.message:"recipe failed");process.exitCode=1;}).finally(()=>db.$disconnect());
