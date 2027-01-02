/** Local/CI fixture only, never on a production database. */
import { PrismaClient } from "@prisma/client";
import {createHash,randomBytes,randomUUID} from "node:crypto";
import {mkdir,writeFile} from "node:fs/promises";
import path from "node:path";
import fixture from "../e2e/fixtures/guide-exemple.json";
import {rulesGuideSchema} from "../src/lib/validation/rules-guide";
import {canonicalGuideSha} from "../src/lib/griotte/consultation-pin";
import {approveCatalogue,type CatalogueManifest} from "../src/lib/griotte/catalogue-authority";
import type {QualificationPack} from "../src/lib/griotte/qualification-pack";
const h=(s:string)=>s.repeat(64);
async function main(){
 const database=process.env.E2E_DATABASE_URL,directory=process.env.MPG_GRIOTTE_CATALOGUE_DIR,books=process.env.RULEBOOKS_DIR;
 if(process.env.MPG_R56_REFERENCE_E2E!=="1"||!database||database!==process.env.DATABASE_URL||new URL(database).hostname!=="127.0.0.1"||!directory||!books||!directory.startsWith("/tmp/mpg-r56-qualified-")||!books.startsWith("/tmp/mpg-r56-qualified-"))throw Error("Synthetic isolated fixture only");
 const db=new PrismaClient({datasources:{db:{url:database}}});try{
 const owner=await db.user.findUniqueOrThrow({where:{email:"e2e@example.com"}}),code=`g56_${randomBytes(32).toString("base64url")}`,legacy=randomUUID().replace(/-/g,"").slice(0,12),nightCode=randomUUID().replace(/-/g,"");
 const archiveUrl="https://archive.invalid/fixture.html?signature=R56-ARCHIVE-CANARY";
 const guide=rulesGuideSchema.parse({...fixture,formatVersion:"3",jeu:{...fixture.jeu,id:"r56-demo",editionConnue:"Edition synthétique R56"},sources:[{...fixture.sources[0],pages:8},{id:"archive",titre:"Errata synthétique",fichier:archiveUrl}],fiches:fixture.fiches.map((f,i)=>({...f,pv:[],essentiel:i===0?[{t:"p",x:"Avoir le plus d’étoiles."}]:f.essentiel})),pointsAVerifier:[]});
 const game=await db.game.create({data:{name:"R56 Jeu qualifié",slug:randomUUID(),bggId:1234567,minPlayers:2,maxPlayers:4,rulesGuide:{create:{content:JSON.parse(JSON.stringify(guide))}}}});const night=await db.night.create({data:{ownerId:owner.id,shareCode:nightCode,title:"R56 soirée fictive",date:new Date(Date.now()+86400000)}});
 const bytes=Buffer.from("%PDF-1.4\nR56 synthetic source canary only\n"),archive=Buffer.from("<html>R56 archive synthetic canary</html>"),sha=createHash("sha256").update(bytes).digest("hex"),archiveSha=createHash("sha256").update(archive).digest("hex"),storedName=`griotte-reference-${randomUUID()}.pdf`;
 const book=await db.gameRulebook.create({data:{gameId:game.id,title:fixture.sources[0].titre,fileName:"r56-private-source.pdf",storedName,sizeBytes:bytes.length}});await mkdir(books,{recursive:true});await mkdir(directory,{recursive:true});const bookFile=path.join(books,storedName);await writeFile(bookFile,bytes,{flag:"wx"});await writeFile(path.join(directory,"archive.html"),archive,{flag:"wx"});
 const source={id:"livret",sha256:sha,title:fixture.sources[0].titre,printedPages:8,physicalPages:8,offset:0};
 const pack:QualificationPack={format:"qualification-v1",edition:"r56-demo-edition",guideId:"r56-demo",gameBggId:1234567,guideSha:canonicalGuideSha(guide),sources:[source],modules:["base"],factions:[],context:[{key:"joueurs",kind:"integer",min:2,max:4}],globalRequires:[],anchors:[{id:"ref-0",sourceId:"livret",section:"But du jeu",pages:[2],precision:"atomic"}],cards:[{id:"but-du-jeu",theme:"bases",module:"base",review:{status:"reviewed",reviewSha:h("a"),devSha:h("c"),holdoutSha:h("d")},anchors:["ref-0"],fragments:[{level:"essentiel",index:0,sha256:canonicalGuideSha(guide.fiches[0].essentiel[0]),anchors:["ref-0"]}],requires:[{key:"joueurs",values:[2,3]}],links:[]}]};
 const manifest:CatalogueManifest={format:"catalogue-authority-v1",ownerId:owner.id,entries:[{gameId:game.id,bggId:1234567,guideId:"r56-demo",edition:"r56-demo-edition",editionText:guide.jeu.editionConnue!,guideSha:pack.guideSha,packFile:"r56.json",packSha:canonicalGuideSha(pack),prompts:[{key:"joueurs",label:"Combien de joueurs ?",help:"Compte les participants."}],sources:[{...source,gameId:game.id,module:null,rulebookId:book.id,bytes:bytes.length}],archives:[{id:"archive",gameId:game.id,kind:"html-snapshot",file:"archive.html",title:"Errata synthétique",url:archiveUrl,capturedAt:"2027-01-02",sha256:archiveSha,bytes:archive.length,section:"Errata"}]}]};
 const digest=canonicalGuideSha(manifest);if(!approveCatalogue(manifest,digest,owner.id))throw Error("Fixture manifest invalid");await writeFile(path.join(directory,"r56.json"),JSON.stringify(pack),{flag:"wx"});await writeFile(path.join(directory,"catalogue.json"),JSON.stringify(manifest),{flag:"wx"});await db.user.update({where:{id:owner.id},data:{workspaceGuestCode:code,libraryShareCode:legacy}});
 console.log(JSON.stringify({gameId:game.id,ownerId:owner.id,code,legacy,nightId:night.id,nightCode,bookFile,bookId:book.id,bookSha:sha,packSha:manifest.entries[0].packSha,manifestSha:digest}));
 }finally{await db.$disconnect();}}
main().catch(e=>{console.error(e);process.exitCode=1;});
