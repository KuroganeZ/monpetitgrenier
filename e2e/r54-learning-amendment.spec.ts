import {expect,test} from "@playwright/test";
import {PrismaClient} from "@prisma/client";
import {randomUUID,createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {mkdir,rm,writeFile} from "node:fs/promises";
import path from "node:path";
import {loginAsOwner} from "./helpers";

test("R54 reviewed learning amendment migrates progress once and preserves exact visuals",async({page})=>{
 test.setTimeout(120_000);
 const db=new PrismaClient({datasources:{db:{url:process.env.E2E_DATABASE_URL}}});
 const rawGuide=JSON.parse(readFileSync("e2e/fixtures/guide-v2.json","utf8"));
 const pack=JSON.parse(readFileSync("e2e/fixtures/learning-pack/apprentissage.json","utf8"));
 const oldVersion="andromeda-v1-illustre-relue",newVersion="andromeda-v1-r54-proposition-pv";
 pack.version=newVersion;pack.configurations[0].id="unite-1";pack.configurations[0].etapes[0].id="unity-launch";
 const game=await db.game.create({data:{name:"R54 synthetic migration fixture",slug:randomUUID(),minPlayers:2,maxPlayers:3,rulesGuide:{create:{content:{...rawGuide,apprentissageV1:pack}}}}});
 const base="/library/"+game.id+"/guide";
 const k=(v:string,c?:string)=>"mpg-apprentissage:"+base+":"+v+":"+(c===undefined?"selection":"config:"+c);
 const c=pack.configurations[0],step=c.etapes[0],next=c.etapes[1],correct=step.exercice.choix.find((x:{correct:boolean})=>x.correct).id;
 const progress={checked:[c.materiel[0].id],completed:[step.id,next.id],active:next.id,started:true,answers:{[step.id]:correct}};
 const dir=process.env.RULEBOOKS_DIR??path.resolve(process.env.CI?".next/standalone":".",".rulebooks");
 const manifest=JSON.parse(readFileSync("e2e/fixtures/learning-pack/manifest.json","utf8"));
 const paths:string[]=[];
 try{
  await mkdir(dir,{recursive:true});
  for(const a of manifest.assets)for(const version of [oldVersion,newVersion]){
   const file=path.join(dir,"guide-"+createHash("sha256").update(JSON.stringify([game.id,version,a.assetId])).digest("hex")+".webp");
   const bytes=readFileSync(path.join("e2e/fixtures/learning-pack","assets",a.assetId+".webp"));
   await writeFile(file,bytes,{flag:"wx"});paths.push(file);
  }
  await loginAsOwner(page);
  await page.evaluate(({selection,config,id,progress})=>{localStorage.setItem(selection,id);localStorage.setItem(config,JSON.stringify(progress));},{selection:k(oldVersion),config:k(oldVersion,c.id),id:c.id,progress});
  await page.goto(base+"/decouvrir");
  await expect.poll(()=>page.evaluate(key=>localStorage.getItem(key),k(newVersion))).toBe(c.id);
  const read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)??"null"),k(newVersion,c.id));
  await expect.poll(read).toEqual({...progress,completed:[next.id],answers:{},active:step.id});
  await expect(page.getByRole("heading",{name:step.titre})).toBeVisible();
  expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)??"null"),k(oldVersion,c.id))).toEqual(progress);
  const a=manifest.assets[0],q=await page.request.get(base+"/visuels/"+newVersion+"/"+a.assetId);
  expect(q.status()).toBe(200);expect(createHash("sha256").update(await q.body()).digest("hex")).toBe(a.sha256);
  const newProgress={...progress,checked:[],completed:[],answers:{},active:next.id};
  await page.evaluate(({key,p})=>localStorage.setItem(key,JSON.stringify(p)),{key:k(newVersion,c.id),p:newProgress});
  await page.reload();await expect.poll(read).toEqual(newProgress);
 }finally{
  for(const f of paths)await rm(f,{force:true});await db.game.delete({where:{id:game.id}});await db.$disconnect();
 }
});
