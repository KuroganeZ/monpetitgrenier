/** Private, dedicated loopback recipe. Provide the separately authorized
 * H24 fixture directory; never commit or print its PDF/guide content. */
import assert from "node:assert/strict";
import { readFile,writeFile,mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { hash } from "bcryptjs";
import { PrismaClient, Prisma } from "@prisma/client";
import { chromium,expect,type Page } from "@playwright/test";
import { CONSULTATION_REGISTRY,canonicalGuideSha } from "@/lib/griotte/consultation-pin";
import { rulesGuideSchema } from "@/lib/validation/rules-guide";
import { legacyQualificationPack } from "@/lib/griotte/qualification-pack";
import { consultationPath } from "@/lib/griotte/consultation-view";

const dbUrl=process.env.DATABASE_URL;
if(process.env.MPG_R44_RECIPE!=="1"||!dbUrl||dbUrl!==process.env.E2E_DATABASE_URL||
   !dbUrl.includes("r44-test-only@127.0.0.1:55496/")||!process.env.R44_STAGE_DIRECTORY||!process.env.RULEBOOKS_DIR||
   !process.env.MPG_GRIOTTE_CONSULTATION_MANIFEST)throw Error("Dedicated R44 loopback recipe only");
const db=new PrismaClient();
const keys=["root","eclipse","eternal"] as const;
const pinFor=(k:typeof keys[number])=>CONSULTATION_REGISTRY[k];
const base="http://127.0.0.1:31426";
const ownerEmail="r44-owner@example.test",foreignEmail="r44-other@example.test",password="r44-fixture-only";
const click=(p:Page,name:string)=>p.getByRole("button",{name,exact:true}).click();
async function guideFor(k:typeof keys[number]){
 const raw=JSON.parse(await readFile(path.join(process.env.R44_STAGE_DIRECTORY!,"guides",k+".json"),"utf8"));
 const guide=rulesGuideSchema.parse(raw);assert.equal(canonicalGuideSha(guide),pinFor(k).guideSha);
 return {raw,guide};
}
async function seed(){
 const owner=await db.user.upsert({where:{email:ownerEmail},update:{},create:{email:ownerEmail,name:"R44 synthetic owner",passwordHash:await hash(password,10)}});
 await db.user.upsert({where:{email:foreignEmail},update:{},create:{email:foreignEmail,name:"R44 synthetic other",passwordHash:await hash(password,10)}});
 await mkdir(process.env.RULEBOOKS_DIR!,{recursive:true});
 const guides=[];
 for(const k of keys){
  const p=pinFor(k),bytes=await readFile(path.join(process.env.R44_STAGE_DIRECTORY!,"pdfs",k+".pdf"));
  assert.equal(bytes.length,p.sourceBytes);assert.equal(createHash("sha256").update(bytes).digest("hex"),p.sourceSha);
  const {raw,guide}=await guideFor(k);const pack=legacyQualificationPack(p,guide);assert.ok(pack);
  assert.equal(pack.cards.length,Object.values(p.tranche).flat().length);
  const game=await db.game.upsert({where:{bggId:p.bggId},update:{},create:{name:"R44 "+p.label,slug:"r44-"+k,bggId:p.bggId,minPlayers:2,maxPlayers:6}});
  const storedName="r44-"+k+".pdf";await writeFile(path.join(process.env.RULEBOOKS_DIR!,storedName),bytes);
  const book=await db.gameRulebook.upsert({where:{storedName},update:{},create:{gameId:game.id,title:p.sourceTitle,fileName:storedName,storedName,sizeBytes:bytes.length}});
  await db.rulesGuide.upsert({where:{gameId:game.id},update:{content:raw as Prisma.InputJsonValue},create:{gameId:game.id,content:raw as Prisma.InputJsonValue}});
  guides.push({gameId:game.id,rulebookId:book.id,edition:p.edition,guideSha:p.guideSha,sourceSha:p.sourceSha});
 }
 await writeFile(process.env.MPG_GRIOTTE_CONSULTATION_MANIFEST!,JSON.stringify({ownerId:owner.id,guides}));
 console.log("Seed: private source bytes and canonical guide hashes verified on 3 games; synthetic owner only.");
}
async function test(){
 if(!process.env.CHROMIUM_PATH)throw Error("Chromium executable required");
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage"]});
 let checks=0;
 const articleTimesMs:number[]=[];
 const passed=()=>checks++;
 const login=async(p:Page,email:string)=>{
  await p.goto(base+"/login");await p.getByLabel("Email").fill(email);await p.getByLabel("Mot de passe").fill(password);
  await click(p,"Se connecter");await p.waitForURL(u=>!u.pathname.startsWith("/login"),{timeout:40_000});
 };
 const api=async(p:Page,body:unknown)=>{
  const response=await p.request.post(base+"/api/griotte/consulter",{data:body});const content=await response.json();
  assert.match(response.headers()["cache-control"],/private, no-store/);
  return {code:response.status(),content};
 };
 const facts={
   root:{joueurs:4,mode:"standard","module:riviere":true,"faction:marquise":true,"faction:canopee":true,"faction:culte":true},
   eclipse:{joueurs:4},eternal:{joueurs:4,profil:true},
 };
 try{
  const owner=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:"block"});owner.setDefaultTimeout(20_000);
  const errors:string[]=[];owner.on("pageerror",e=>errors.push(e.message));
  const anonymous=await browser.newPage();const a=await api(anonymous,{op:"descriptor",game:"root"});assert.equal(a.code,401);assert.deepEqual(a.content,{status:"blocked"});passed();await anonymous.close();
  await login(owner,ownerEmail);
  for(const k of keys){
   const pin=pinFor(k);const {guide}=await guideFor(k);const q=await api(owner,{op:"descriptor",game:k});
   assert.equal(q.content.status,"descriptor");assert.equal(q.content.descriptor.edition,pin.edition);passed();
   const descriptor=q.content.descriptor;
   const body={descriptor,facts:facts[k]};
   const home=await api(owner,{op:"home",...body});
   assert.deepEqual(home.content.themes.map((x:{id:string})=>x.id),Object.keys(pin.tranche));passed();
   const allowed=new Set(Object.values(pin.tranche).flat() as readonly string[]);
   for(const f of guide.fiches){
    const started=performance.now();
    const ans=await api(owner,{op:"article",id:f.id,...body});
    if(allowed.has(f.id))articleTimesMs.push(performance.now()-started);
    if(allowed.has(f.id)){
      assert.equal(ans.code,200,k+":"+f.id);assert.equal(ans.content.status,"article");assert.equal(ans.content.id,f.id);
      assert.equal(canonicalGuideSha(ans.content.body),canonicalGuideSha({essentiel:f.essentiel,detail:f.detail}),k+":"+f.id+" body");
      assert.deepEqual(ans.content.proof.map((p:{section:string;pages:number[]})=>({section:p.section,pages:p.pages})),f.refs.map(r=>({section:r.section,pages:r.pages})));
      assert.ok(ans.content.proof.every((p:{sha256:string;revision:string})=>p.sha256===pin.sourceSha&&p.revision===descriptor.version));
      const val=await api(owner,{op:"validate",id:f.id,...body});assert.deepEqual(val.content,{status:"valid"});passed();
    }else{
      assert.equal(ans.code,403,k+":"+f.id);assert.deepEqual(ans.content,{status:"blocked"});
    }
    passed();
   }
   for(const [theme,ids] of Object.entries(pin.tranche)){
     const ans=await api(owner,{op:"theme",id:theme,...body});assert.deepEqual(ans.content.items.map((x:{id:string})=>x.id),ids);passed();
   }
   const stale=await api(owner,{op:"home",...body,descriptor:{...descriptor,version:"0".repeat(64)}});assert.equal(stale.code,409);assert.deepEqual(stale.content,{status:"changed"});passed();
   const foreign=await api(owner,{op:"home",...body,facts:k==="root"?{profil:true}:{"faction:culte":true}});assert.equal(foreign.code,403);assert.deepEqual(foreign.content,{status:"blocked"});passed();
   const arbitrary=await api(owner,{op:"home",...body,facts:{"faction:alliance":true}});assert.equal(arbitrary.code,400);assert.deepEqual(arbitrary.content,{status:"blocked"});passed();
   const first=Object.values(pin.tranche)[0][0];
   await owner.goto(base+consultationPath(k)+"/fiche/"+first);
   if(k==="eternal"){await expect(owner.getByRole("region",{name:"Contexte nécessaire"})).toBeVisible();await click(owner,"Oui");}
   await expect(owner.locator("[data-guided-article]")).toBeVisible();
   await click(owner,"Voir les sources");await expect(owner.locator("[data-consultation-proof]")).toHaveAttribute("open","");
   await owner.reload();await expect(owner.locator("[data-guided-article]")).toBeVisible();passed();
   const disallowed=guide.fiches.find(f=>!allowed.has(f.id))!;
   await owner.goto(base+consultationPath(k)+"/fiche/"+disallowed.id);
   await expect(owner.getByText("Ce lien ne relève pas de cette tranche ou sa source n’est plus vérifiable. Retourne aux thèmes.")).toBeVisible();
   await expect(owner.locator("[data-guided-article]")).toHaveCount(0);passed();
   console.log(k,"full API coverage:",allowed.size,"allowed;",guide.fiches.length-allowed.size,"blocked; UI article/source/reload and unavailable card verified.");
  }
  // Existing H24 context and projection remain in force.
  const rd=(await api(owner,{op:"descriptor",game:"root"})).content.descriptor;
  const culte=await api(owner,{op:"article",descriptor:rd,id:"culte-aurore",facts:{}});assert.equal(culte.content.state,"inconnu");passed();
  const contrad=await api(owner,{op:"article",descriptor:rd,id:"culte-aurore",facts:{"faction:culte":false}});assert.equal(contrad.content.state,"incompatible");passed();
  const ed=(await api(owner,{op:"descriptor",game:"eternal"})).content.descriptor;
  const joy4=(await api(owner,{op:"article",descriptor:ed,id:"joyaux",facts:{profil:true,joueurs:4}})).content;
  const joy3=(await api(owner,{op:"article",descriptor:ed,id:"joyaux",facts:{profil:true,joueurs:3}})).content;
  assert.equal(joy3.status,"article");assert.equal(joy4.status,"article");
  assert.equal(joy3.body.essentiel.length,joy4.body.essentiel.length-1);assert.equal(joy3.body.detail.length,joy4.body.detail.length-1);passed();
  const wrongProfile=await api(owner,{op:"home",descriptor:ed,facts:{profil:false}});assert.equal(wrongProfile.content.status,"withheld");passed();
  // Independently exercise all three unchanged H24 arbiter entry-points
  // with the same private guides (no verdict generated from the new pack).
  const cases=new Set<string>();
  for(const k of keys){
    await owner.goto(base+"/griotte/arbitrer");
    await click(owner,"R44 "+pinFor(k).label);
    await click(owner,"Commencer · édition confirmée");
    await expect(owner).toHaveURL(/\?case=/);
    const id=new URL(owner.url()).searchParams.get("case")!;
    assert.match(id,/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
    const game=await db.game.findUniqueOrThrow({where:{bggId:pinFor(k).bggId}});
    assert.equal((await db.griotteCase.findUniqueOrThrow({where:{id}})).gameId,game.id);
    cases.add(id);await owner.reload();await expect(owner.getByRole("button",{name:"Je ne sais pas",exact:true})).toBeVisible();passed();
  }
  assert.equal(cases.size,3);
  const other=await browser.newPage();await login(other,foreignEmail);
  const denied=await api(other,{op:"descriptor",game:"root"});assert.equal(denied.code,403);assert.deepEqual(denied.content,{status:"blocked"});passed();
  // Invalid source or guide pin kills even existing article retrieval; never
  // touch originals, only synthetic database/staged copy used by this harness.
  const root=await db.game.findUniqueOrThrow({where:{bggId:237182}});
  const row=await db.rulesGuide.findUniqueOrThrow({where:{gameId:root.id}});
  await db.rulesGuide.update({where:{gameId:root.id},data:{content:{...row.content as object,statut:"valide"}}});
  const badGuide=await api(owner,{op:"descriptor",game:"root"});assert.equal(badGuide.code,403);passed();
  await db.rulesGuide.update({where:{gameId:root.id},data:{content:row.content as Prisma.InputJsonValue}});
  const staged=path.join(process.env.RULEBOOKS_DIR!,"r44-root.pdf"), original=await readFile(staged);
  const corrupt=Buffer.from(original);corrupt[0]^=1;await writeFile(staged,corrupt);
  const badSource=await api(owner,{op:"descriptor",game:"root"});assert.equal(badSource.code,403);passed();
  await writeFile(staged,original);
  assert.deepEqual(errors,[]);
  const times=articleTimesMs.sort((a,b)=>a-b);assert.equal(times.length,25);
  console.log("25 verified article round-trip times (loopback only): p50="+Math.round(times[12])+"ms p95="+Math.round(times[Math.ceil(times.length*0.95)-1])+"ms max="+Math.round(times[times.length-1])+"ms");
  console.log("PASS",checks,"HTTP/UI assertions; malformed/foreign/stale/source/owner fail closed; identical H24 bodies/proofs, no uncaught browser errors.");
 }finally{await browser.close();}
}
(process.argv[2]==="seed"?seed():test()).catch(e=>{console.error(e instanceof Error?e.message:"recipe failed");process.exitCode=1;}).finally(()=>db.$disconnect());
