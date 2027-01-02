/** R51 private recipe importer. Intentionally refuses production DB hosts.
 * Supply an immutable package under an authorized private folder:
 * guide.json, apprentissage.json, manifest.json, assets/*.webp,
 * sources.json, books/*.pdf. No protected files belong in the repository. */
import path from "node:path";
import {createHash} from "node:crypto";
import {lstat,readFile,realpath} from "node:fs/promises";
import {z} from "zod";
import {db} from "@/lib/db";
import {rulesGuideImportSchema} from "@/lib/validation/rules-guide";
import {guideLearningSchema,learningManifestSchema} from "@/lib/validation/guide-learning";
import {learningVisuals} from "@/lib/rules-guide/learning";
import {webpDimensions} from "@/lib/rules-guide/webp";
import {canonicalGuideSha} from "@/lib/griotte/consultation-pin";
import {saveRulesGuide,getRulesGuideWithConsultationRevision} from "@/server/rules-guide";
import {importGuideLearning} from "@/server/guide-learning-assets";
import {addCatalogueReferenceRulebook,verifyRulebookForConsultation} from "@/server/rulebooks";
import {MAX_RULEBOOKS_PER_GAME,MAX_PRIVATE_REFERENCE_PDF_BYTES,isPdf} from "@/lib/validation/rulebook";
import {rawRulesFamilyProtected} from "@/server/griotte-raw-quarantine";
const id=z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const sha=z.string().regex(/^[a-f0-9]{64}$/);
const source=z.strictObject({id:z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/),gameId:id,filename:z.string().regex(/^[^\x00-\x1f\x7f/\\]+\.pdf$/i).max(255),title:z.string().min(1).max(200),sha256:sha,bytes:z.number().int().min(5).max(MAX_PRIVATE_REFERENCE_PDF_BYTES),physicalPages:z.number().int().min(1),printedPages:z.number().int().min(1),offset:z.number().int().min(0),module:z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/).nullable()});
const configSchema=z.strictObject({gameId:id,bggId:z.number().int().positive(),sources:z.array(source).min(1).max(20),unattached:z.array(z.object({id:z.string().min(1),reason:z.string().min(1)}).strict()).max(20)});
const digest=(bytes:Uint8Array)=>createHash("sha256").update(bytes).digest("hex");
const unique=(values:readonly unknown[])=>new Set(values).size===values.length;
function fail(reason:string):never{throw Error(reason);}
function isolationGuard(){
 if(process.env.MPG_R51_OPERATOR_INSTALL!=="1"||process.env.MPG_R51_RECIPE_ONLY!=="1")fail("Recipe operator flags required.");
 const url=new URL(process.env.DATABASE_URL??"");
 if(url.protocol!=="postgresql:"||!(/^mpg-r51-recette-db-[a-z0-9-]+$/.test(url.hostname)||(url.hostname==="127.0.0.1"&&url.port==="55481"&&url.pathname==="/postgres")))fail("DB host not an R51 recipe target.");
 if(!process.env.RULEBOOKS_DIR)fail("Explicit recipe rulebooks directory required.");
}
async function bounded(folder:string,relative:string,max:number){
 const target=path.resolve(folder,relative),prefix=folder+path.sep;
 if(!target.startsWith(prefix)||await realpath(target)!==target)fail("Invalid private file path.");
 const info=await lstat(target);if(!info.isFile()||info.isSymbolicLink()||info.size<1||info.size>max)fail("Invalid private file.");
 const data=await readFile(target);if(data.length!==info.size)fail("Private file changed.");return data;
}
const parse=(data:Buffer)=>JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(data));
async function main(){
 isolationGuard();const folder=await realpath(process.argv[2]??fail("Folder required"));
 const apply=process.argv.includes("--apply"),approval=process.argv.find(s=>s.startsWith("--expect="))?.slice(9);
 const json=await bounded(folder,"guide.json",4*1024*1024),packBytes=await bounded(folder,"apprentissage.json",4*1024*1024),manifestBytes=await bounded(folder,"manifest.json",4*1024*1024),sourcesBytes=await bounded(folder,"sources.json",100_000);
 const full=rulesGuideImportSchema.parse(parse(json)),pack=guideLearningSchema.parse(parse(packBytes)),manifest=learningManifestSchema.parse(parse(manifestBytes)),config=configSchema.parse(parse(sourcesBytes));
 if(full.formatVersion!=="3"||!full.apprentissageV1||canonicalGuideSha(pack)!==canonicalGuideSha(full.apprentissageV1)||manifest.version!==pack.version||manifest.jsonSha256!==digest(packBytes)||manifest.jeu!==full.jeu.nom||manifest.edition!==(full.jeu.editionConnue??"non renseignée"))fail("Candidate or learning manifest mismatch.");
 const guide={...full};delete guide.apprentissageV1;
 const target=await db.game.findUnique({where:{id:config.gameId},select:{id:true,bggId:true,parentGameId:true,partedAt:true}});
 if(!target||target.bggId!==config.bggId||target.parentGameId!==null||target.partedAt!==null||await rawRulesFamilyProtected(config.gameId))fail("Wrong/protected game identity.");
 const previous=await getRulesGuideWithConsultationRevision(config.gameId);if(previous?.guide.apprentissageV1)fail("Existing private learning must be reviewed/detached separately.");
 const raw=await db.rulesGuide.findUnique({where:{gameId:config.gameId},select:{updatedAt:true}});if(raw&&!previous)fail("Existing invalid guide must not be overwritten.");
 const revision=previous?.revision??"absent";
 const visuals=learningVisuals(pack),assets=new Map(manifest.assets.map(a=>[a.assetId,a]));if(assets.size!==visuals.size)fail("Asset manifest mismatch.");
 for(const [assetId,v] of visuals){const rec=assets.get(assetId)??fail("Unknown asset");const bytes=await bounded(folder,"assets/"+assetId+".webp",8*1024*1024),dims=webpDimensions(bytes);if(!dims||dims.width!==v.largeur||dims.height!==v.hauteur||dims.width!==rec.largeur||dims.height!==rec.hauteur||bytes.length!==rec.bytes||digest(bytes)!==rec.sha256)fail("Asset hash/dimension mismatch.");}
 const ids=[...config.sources.map(s=>s.id),...config.unattached.map(s=>s.id)];if(!unique(ids)||ids.length!==guide.sources.length||!guide.sources.every(s=>ids.includes(s.id))||!unique(config.sources.map(s=>s.filename))||!unique(config.sources.map(s=>s.sha256)))fail("Source inventory mismatch.");
 const added=new Map<string,number>();
 for(const s of config.sources){
  const doc=guide.sources.find(d=>d.id===s.id);if(!doc||doc.titre!==s.title||doc.pages!==s.printedPages||s.offset+s.printedPages>s.physicalPages||(s.gameId!==config.gameId&&!s.module))fail("Source metadata mismatch.");
  const row=await db.game.findUnique({where:{id:s.gameId},select:{id:true,parentGameId:true,partedAt:true}});if(!row||row.partedAt!==null||(row.id===config.gameId?row.parentGameId!==null:row.parentGameId!==config.gameId)||await rawRulesFamilyProtected(s.gameId))fail("Source belongs to another/protected family.");
  const bytes=await bounded(folder,"books/"+s.filename,MAX_PRIVATE_REFERENCE_PDF_BYTES);if(!isPdf(bytes)||bytes.length!==s.bytes||digest(bytes)!==s.sha256)fail("Source PDF hash mismatch.");added.set(s.gameId,(added.get(s.gameId)??0)+1);
 }
 for(const [gameId,add] of added){if(await db.gameRulebook.count({where:{gameId}})+add>MAX_RULEBOOKS_PER_GAME)fail("Rulebook limit; no replacement permitted.");}
 const expected=canonicalGuideSha({gameId:config.gameId,bggId:config.bggId,revision,guide:digest(json),pack:digest(packBytes),manifest:digest(manifestBytes),sources:digest(sourcesBytes)});
 console.log(JSON.stringify({status:"PLAN",gameId:config.gameId,previousRevision:revision,expected,fiches:guide.fiches.length,configurations:pack.configurations.length,assets:assets.size,sources:config.sources.length,unattached:config.unattached.length,apply}));
 if(!apply)return;if(approval!==expected)fail("Dry-run fingerprint required.");
 await db.$transaction(async tx=>{const current=await tx.rulesGuide.findUnique({where:{gameId:config.gameId},select:{updatedAt:true}});if((current?.updatedAt.toISOString()??null)!==(raw?.updatedAt.toISOString()??null))fail("Guide revised since preflight.");await saveRulesGuide(config.gameId,guide,tx);},{isolationLevel:"Serializable"});
 const plan=await importGuideLearning(config.gameId,folder);if(!plan.identityMatches)fail("Manifest target mismatch: no forced import.");
 await importGuideLearning(config.gameId,folder,{apply:true,expectGuide:plan.guideSha256,expectPack:plan.packSha256,expectManifest:plan.manifestSha256,expectRevision:plan.revision});
 const installed=await getRulesGuideWithConsultationRevision(config.gameId);if(!installed||canonicalGuideSha(installed.guide)!==canonicalGuideSha(full))fail("Installed guide differs from candidate.");
 const receipts=[];
 for(const s of config.sources){const bytes=await bounded(folder,"books/"+s.filename,MAX_PRIVATE_REFERENCE_PDF_BYTES);const result=await addCatalogueReferenceRulebook({gameId:s.gameId,title:s.title,fileName:s.filename,bytes,expectedSha:s.sha256});if(!result.ok)fail(result.error);if(!await verifyRulebookForConsultation(s.gameId,result.id,s.sha256,s.bytes))fail("Installed source mismatch.");receipts.push({...s,rulebookId:result.id});}
 console.log(JSON.stringify({status:"RECIPE_IMPORT_OK",gameId:config.gameId,guideSha:canonicalGuideSha(installed.guide),revision:installed.revision,receipts}));
}
main().catch(e=>{console.error(e instanceof Error?e.message:"Recipe import failed");process.exitCode=1;}).finally(()=>db.$disconnect());
