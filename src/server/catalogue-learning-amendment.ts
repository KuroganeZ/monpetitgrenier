// Separate, private Andromeda learning amendment: only exact quiz/version delta
// and hash-identical asset aliases. This operator cannot activate catalogue authority.
import "server-only";
import {classifyPrivateRecovery,assertPrivateRecoveryNonce} from "@/lib/griotte/r54-recovery";
import {publishPrivateReceipt,recordPrivateRollbackIntent,writeIdempotentPrivateReceipt} from "./catalogue-recovery";
import path from "node:path";
import {randomBytes} from "node:crypto";
import {mkdir} from "node:fs/promises";
import type {Prisma} from "@prisma/client";
import {z} from "zod";
import {db} from "@/lib/db";
import {canonicalGuideSha} from "@/lib/griotte/consultation-pin";
import {rulesGuideImportSchema} from "@/lib/validation/rules-guide";
import {guideLearningSchema,learningManifestSchema,type GuideLearning} from "@/lib/validation/guide-learning";
import {learningVisuals} from "@/lib/rules-guide/learning";
import {MAX_UPLOAD_BYTES} from "@/lib/validation/rulebook";
import {r53Digest,r53Id,r53Sha,r53Sources,r53ReferenceIdentity,type R53Sources} from "@/lib/griotte/catalogue-production-plan";
import {r54LearningBatch,r54LearningAmendment,assertLearningAmendment,assertLearningGuideOnly,assertLearningAliasManifest,assertLearningEnvironment,type R54LearningBatch,type R54LearningAmendment} from "@/lib/griotte/catalogue-learning-amendment-plan";
import {r53Directory,r53Read,r53Write,r53FileReceipt,r53Json,r53Publish,R53_MAX_JSON,R53_MAX_ASSET} from "./catalogue-production-files";
import {rawRulesFamilyProtected} from "./griotte-raw-quarantine";
import {learningAssetName} from "./guide-learning-assets";
import {readR53GuideRow,updateR54LearningGuide,restoreR54LearningGuide,type R53GuideRow} from "./rules-guide";
import {readR53BookRows} from "./rulebooks";

const fail=(m:string):never=>{throw Error(m)};
const hash=canonicalGuideSha,same=(a:unknown,b:unknown)=>hash(a)===hash(b);
const MAX_PLAN=32*1024*1024,MAX_BACKUP=20*1024**3,iso=z.string().datetime();
const guideRow=z.strictObject({id:r53Id,gameId:r53Id,content:z.unknown(),updatedAt:iso,guestShareCode:z.string().nullable(),guestEtapes:z.array(z.string()),revision:r53Sha});
const bookRow=z.strictObject({id:r53Id,gameId:r53Id,title:z.string(),fileName:z.string(),storedName:z.string(),sizeBytes:z.number().int().positive(),uploadedAt:iso});
const gameRow=z.strictObject({id:r53Id,bggId:z.number().int().nullable(),name:z.string(),slug:z.string(),parentGameId:r53Id.nullable(),partedAt:iso.nullable()});
const aliasSchema=z.strictObject({oldName:z.string().regex(/^guide-[a-f0-9]{64}\.webp$/),newName:z.string().regex(/^guide-[a-f0-9]{64}\.webp$/),sha256:r53Sha,bytes:z.number().int().positive()});
type Alias=z.infer<typeof aliasSchema>;
type Input={amendment:R54LearningAmendment;old:GuideLearning;next:GuideLearning;aliases:Alias[];sources:R53Sources;familyIds:string[];manifestGame:string;manifestEdition:string};
const snapshotSchema=z.strictObject({ownerId:r53Id,guide:guideRow,identities:z.array(gameRow),books:z.array(z.strictObject({row:bookRow,sha256:r53Sha,bytes:z.number().int().positive()})),oldAssets:z.array(z.strictObject({name:z.string(),sha256:r53Sha,bytes:z.number().int().positive()}))});
type Snapshot=z.infer<typeof snapshotSchema>;
const planSchema=z.strictObject({format:z.literal("r54-learning-private-plan-v1"),batch:r54LearningBatch,before:snapshotSchema,backupRoot:z.string().min(1),inputSha:r53Sha,installNonceSha:r53Sha,rollbackNonceSha:r53Sha});
const receiptSchema=z.strictObject({format:z.literal("r54-learning-committed-v1"),planSha:r53Sha,after:snapshotSchema,afterSha:r53Sha,aliases:z.array(aliasSchema)});
function assertSnapshot(s:Snapshot,sha:string){if(!r53Sha.safeParse(sha).success||hash(s)!==sha)fail("R54 learning snapshot differs.");}
async function target(b:R54LearningBatch,tx:Prisma.TransactionClient=db){
 assertLearningEnvironment(process.env,b.target);await r53Directory(b.target.storageRealpath);
 const x=await tx.$queryRawUnsafe<{database:string;username:string;port:number;systemId:string}[]>('SELECT current_database()::text AS database,current_user::text AS username,inet_server_port()::int AS port,system_identifier::text AS "systemId" FROM pg_control_system()');
 if(x.length!==1||x[0].database!==b.target.database||x[0].username!==b.target.username||x[0].port!==b.target.port||x[0].systemId!==b.target.systemId||await tx.user.count()!==1||!await tx.user.findUnique({where:{id:b.ownerId},select:{id:true}}))fail("R54 learning DB/owner identity differs.");
}
async function load(root:string,b:R54LearningBatch,stage?:string):Promise<Input>{
 const read=async(name:string,sha256:string,max=R53_MAX_JSON)=>{const a=await r53Read(root,name,max,{sha256});if(stage)await r53Write(stage,name,a);return a;};
 const amendment=r54LearningAmendment.parse(r53Json(await read("amendment.json",b.files.amendment)));
 const oldBytes=await read("old-apprentissage.json",b.files.oldLearning),newBytes=await read("new-apprentissage.json",b.files.newLearning);
 const old=guideLearningSchema.parse(r53Json(oldBytes)),next=guideLearningSchema.parse(r53Json(newBytes));
 assertLearningAmendment(old,next,amendment);
 const m=learningManifestSchema.parse(r53Json(await read("old-manifest.json",b.files.oldManifest))),n=learningManifestSchema.parse(r53Json(await read("new-manifest.json",b.files.newManifest)));
 assertLearningAliasManifest(old,next,m,n,oldBytes,newBytes);
 const visual=learningVisuals(old),assets=new Map(m.assets.map(a=>[a.assetId,a])),aliases:Alias[]=[];
 if(assets.size!==visual.size||assets.size!==m.assets.length)fail("R54 learning visual inventory differs.");
 for(const [id,v] of visual){
  const a=assets.get(id)??fail("R54 learning visual missing.");
  if(a.largeur!==v.largeur||a.hauteur!==v.hauteur||a.bytes>R53_MAX_ASSET)fail("R54 learning visual metadata differs.");
  aliases.push({oldName:learningAssetName(b.gameId,old.version,id),newName:learningAssetName(b.gameId,next.version,id),sha256:a.sha256,bytes:a.bytes});
 }
 if(new Set(aliases.flatMap(a=>[a.oldName,a.newName])).size!==2*aliases.length)fail("R54 learning alias collision.");
 const sources=r53Sources.parse(r53Json(await read("sources.json",b.files.sources,100_000)));
 if(sources.gameId!==b.gameId||sources.bggId!==b.bggId||sources.unattached.length)fail("R54 learning source family differs.");
 for(const change of amendment.changes){const source=sources.sources.find(s=>s.id===change.source.id);if(!source||change.source.page>source.printedPages)fail("Approved learning amendment source anchor outside verified PDF.");}
 return {amendment,old,next,manifestGame:m.jeu,manifestEdition:m.edition,aliases:aliases.sort((a,b)=>a.oldName.localeCompare(b.oldName,"en")),sources,familyIds:[...new Set([b.gameId,...sources.sources.map(s=>s.gameId)])].sort()};
}
async function snapshot(tx:Prisma.TransactionClient,b:R54LearningBatch,i:Input):Promise<Snapshot>{
 await target(b,tx);
 const games=await tx.game.findMany({where:{id:{in:i.familyIds}},select:{id:true,bggId:true,name:true,slug:true,parentGameId:true,partedAt:true},orderBy:{id:"asc"}});
 if(games.length!==i.familyIds.length)fail("R54 learning game identity missing.");
 for(const g of games)if(g.partedAt!==null||(g.id===b.gameId?(g.bggId!==b.bggId||g.parentGameId!==null):g.parentGameId!==b.gameId)||await rawRulesFamilyProtected(g.id,tx))fail("R54 learning protected or foreign family.");
 const guide=await readR53GuideRow(tx,b.gameId)??fail("R54 learning guide missing.");
 const books=[];
 for(const row of await readR53BookRows(tx,i.familyIds)){
  if(!/^[a-zA-Z0-9-]+\.pdf$/.test(row.storedName))fail("Invalid existing PDF path.");
  const f=await r53FileReceipt(b.target.storageRealpath,row.storedName,MAX_UPLOAD_BYTES);
  if(f.bytes!==row.sizeBytes)fail("Existing PDF size differs.");
  books.push({row,...f});
 }
 const oldAssets=[];
 for(const a of i.aliases)oldAssets.push({name:a.oldName,...await r53FileReceipt(b.target.storageRealpath,a.oldName,a.bytes,{sha256:a.sha256,bytes:a.bytes})});
 return snapshotSchema.parse({ownerId:b.ownerId,guide,identities:games.map(g=>({...g,partedAt:g.partedAt?.toISOString()??null})),books,oldAssets});
}
const readSnapshot=(b:R54LearningBatch,i:Input)=>db.$transaction(tx=>snapshot(tx,b,i),{isolationLevel:"RepeatableRead",maxWait:15_000,timeout:600_000});
function verify(s:Snapshot,b:R54LearningBatch,i:Input,inspect=false){
 const before=rulesGuideImportSchema.parse(s.guide.content);
 if(before.jeu.nom!==i.manifestGame||(before.jeu.editionConnue??"non renseignée")!==i.manifestEdition||hash(before)!==b.beforeGuideSha||(!inspect&&s.guide.revision!==b.beforeRevision)||!before.apprentissageV1||!same(before.apprentissageV1,i.old))fail("R54 learning exact before guide/revision differs.");
 for(const src of i.sources.sources){
  const id=r53ReferenceIdentity(src.gameId,src.id,src.sha256),row=s.books.find(b=>b.row.id===id.id),doc=before.sources.find(s=>s.id===src.id);
  if(!row||!doc||row.row.gameId!==src.gameId||row.row.fileName!==src.filename||row.row.title!==src.title||row.row.storedName!==id.storedName||row.bytes!==src.bytes||row.sha256!==src.sha256||doc.titre!==src.title||doc.pages!==src.printedPages)fail("R54 learning source R53 identity differs.");
 }
 if(before.sources.length!==i.sources.sources.length)fail("R54 learning source inventory differs.");
 const after=rulesGuideImportSchema.parse({...before,apprentissageV1:i.next});
 assertLearningGuideOnly(before,after,i.amendment);
 if(hash(after)!==b.afterGuideSha)fail("R54 learning amended guide digest differs.");
 return after;
}
function preserved(before:Snapshot,after:Snapshot){
 if(before.ownerId!==after.ownerId||!same(before.identities,after.identities)||!same(before.books,after.books)||!same(before.oldAssets,after.oldAssets)||before.guide.id!==after.guide.id||before.guide.gameId!==after.guide.gameId||before.guide.guestShareCode!==after.guide.guestShareCode||!same(before.guide.guestEtapes,after.guide.guestEtapes))fail("R54 learning unrelated source, asset, identity or guest change.");
}
async function aliases(b:R54LearningBatch,i:Input,publish=false){
 for(const a of i.aliases){
  if(publish){const bytes=await r53Read(b.target.storageRealpath,a.oldName,a.bytes,{sha256:a.sha256,bytes:a.bytes});await r53Publish(b.target.storageRealpath,a.newName,bytes,a.sha256);}
  await r53FileReceipt(b.target.storageRealpath,a.newName,a.bytes,{sha256:a.sha256,bytes:a.bytes});
 }
}
async function backup(root:string,b:R54LearningBatch){await r53Directory(root,true);for(const x of [b.backup.dump,b.backup.rulebooks])await r53FileReceipt(root,x.file,MAX_BACKUP,x);}
export async function inspectLearningAmendment(batchRoot:string,batchFile:string,packages:string){
 await r53Directory(batchRoot,true);await r53Directory(packages,true);
 const b=r54LearningBatch.parse(r53Json(await r53Read(batchRoot,batchFile,200_000)));
 const i=await load(packages,b),s=await readSnapshot(b,i);verify(s,b,i,true);
 return {snapshotSha:hash(s),beforeRevision:s.guide.revision,oldLearningSha:hash(i.old),newLearningSha:hash(i.next),aliases:i.aliases.length};
}
export async function prepareLearningAmendment(batchRoot:string,batchFile:string,packages:string,backupRoot:string,run:string){
 await r53Directory(batchRoot,true);await r53Directory(packages,true);
 const b=r54LearningBatch.parse(r53Json(await r53Read(batchRoot,batchFile,200_000)));
 await backup(backupRoot,b);
 const i=await load(packages,b),s=await readSnapshot(b,i);assertSnapshot(s,b.expectedSnapshotSha);verify(s,b,i);
 if(!path.isAbsolute(run)||path.resolve(run)!==run)fail("Canonical learning run path required.");
 await r53Directory(path.dirname(run),true);for(const root of [packages,backupRoot,b.target.storageRealpath,batchRoot])if(run===root||run.startsWith(root+path.sep)||root.startsWith(run+path.sep))fail("Separate learning run directory required.");
 await mkdir(run,{mode:0o700});await r53Directory(run,true);
 const staged=await load(packages,b,run);if(hash(staged)!==hash(i))fail("Learning input changed while staging.");
 const installNonce=randomBytes(32).toString("hex"),rollbackNonce=randomBytes(32).toString("hex");
 const p={format:"r54-learning-private-plan-v1" as const,batch:b,before:s,backupRoot,inputSha:hash(i),installNonceSha:r53Digest(Buffer.from(installNonce)),rollbackNonceSha:r53Digest(Buffer.from(rollbackNonce))};
 await publishPrivateReceipt(run,"plan.json",p);const stored=planSchema.parse(r53Json(await r53Read(run,"plan.json",MAX_PLAN)));if(!same(stored,p))fail("Learning rollback snapshot differs.");
 return {status:"R54_LEARNING_PREPARED",planSha:hash(stored),installNonce,rollbackNonce,aliases:i.aliases.length};
}
async function plan(run:string,expected:string){
 await r53Directory(run,true);const p=planSchema.parse(r53Json(await r53Read(run,"plan.json",MAX_PLAN)));if(!r53Sha.safeParse(expected).success||hash(p)!==expected)fail("Exact learning plan SHA required.");
 assertSnapshot(p.before,p.batch.expectedSnapshotSha);await backup(p.backupRoot,p.batch);
 const i=await load(run,p.batch);if(hash(i)!==p.inputSha)fail("Staged learning input changed.");
 return {p,i};
}
async function consume(run:string,file:string,nonce:string,sha:string){if(!r53Sha.safeParse(nonce).success||r53Digest(Buffer.from(nonce))!==sha)fail("Learning one-time nonce required.");await publishPrivateReceipt(run,file,{nonceSha:sha});}
export async function applyLearningAmendment(run:string,expected:string,nonce:string){
 const {p,i}=await plan(run,expected),fresh=await readSnapshot(p.batch,i);assertSnapshot(fresh,p.batch.expectedSnapshotSha);verify(fresh,p.batch,i);
 await consume(run,"install.consumed.json",nonce,p.installNonceSha);
 await aliases(p.batch,i,true);
 const rec=await db.$transaction(async tx=>{
  const before=await snapshot(tx,p.batch,i);assertSnapshot(before,p.batch.expectedSnapshotSha);const candidate=verify(before,p.batch,i);
  await aliases(p.batch,i);
  await updateR54LearningGuide(tx,before.guide as R53GuideRow,candidate,i.amendment);
  const after=await snapshot(tx,p.batch,i);preserved(before,after);
  const a=rulesGuideImportSchema.parse(after.guide.content);
  if(hash(a)!==p.batch.afterGuideSha)fail("Learning amended guide differs after write.");
  assertLearningGuideOnly(rulesGuideImportSchema.parse(before.guide.content),a,i.amendment);await aliases(p.batch,i);
  const receipt={format:"r54-learning-committed-v1" as const,planSha:expected,after,afterSha:hash(after),aliases:i.aliases};
  await publishPrivateReceipt(run,"committed.json",receipt);const stored=receiptSchema.parse(r53Json(await r53Read(run,"committed.json",MAX_PLAN)));if(!same(stored,receipt))fail("Learning commit receipt differs.");return stored;
 },{isolationLevel:"Serializable",maxWait:15_000,timeout:600_000});
 return {status:"R54_LEARNING_COMMITTED",afterSha:rec.afterSha,aliases:rec.aliases.length,oldAssetsRetained:true};
}
async function committedReceipt(run:string,p:z.infer<typeof planSchema>,expected:string){
 try{
  const receipt=receiptSchema.parse(r53Json(await r53Read(run,"committed.json",MAX_PLAN)));
  if(receipt.planSha!==expected||hash(receipt.after)!==receipt.afterSha)fail("Exact learning post-state receipt required.");
  return receipt;
 }catch(e){if((e as NodeJS.ErrnoException).code==="ENOENT")return null;throw e;}
}
export async function inspectLearningRecovery(run:string,expected:string){
 const {p,i}=await plan(run,expected),receipt=await committedReceipt(run,p,expected),live=await readSnapshot(p.batch,i);
 const state=classifyPrivateRecovery(hash(live),p.batch.expectedSnapshotSha,receipt?.afterSha);
 let aliasesValid:boolean|null=null;
 if(state==="before")verify(live,p.batch,i);
 if(state==="after"){
  if(!receipt||!same(receipt.aliases,i.aliases))fail("Learning recovery alias receipt differs.");
  preserved(p.before,live);assertLearningGuideOnly(rulesGuideImportSchema.parse(p.before.guide.content),rulesGuideImportSchema.parse(live.guide.content),i.amendment);
  try{await aliases(p.batch,i);aliasesValid=true;}catch{aliasesValid=false;}
 }
 return {status:"R54_LEARNING_RECOVERY_"+state.toUpperCase(),liveSha:hash(live),receiptPresent:!!receipt,aliasesValid,installRetry:state==="before"?"new-plan-only":false,rollbackRetry:state==="after"};
}
export async function rollbackLearningAmendment(run:string,expected:string,afterSha:string,nonce:string){
 const {p,i}=await plan(run,expected),receipt=await committedReceipt(run,p,expected);
 assertPrivateRecoveryNonce(nonce,p.rollbackNonceSha);
 if(!receipt||receipt.afterSha!==afterSha||!same(receipt.aliases,i.aliases))fail("Exact learning post-state receipt required.");
 const result=await db.$transaction(async tx=>{
  const live=await snapshot(tx,p.batch,i),state=classifyPrivateRecovery(hash(live),p.batch.expectedSnapshotSha,afterSha);
  if(state==="before"){verify(live,p.batch,i);return {s:live,changed:false};}
  if(state!=="after")fail("R54 learning stale state; rollback nonce retained, no mutation.");
  preserved(p.before,live);assertLearningGuideOnly(rulesGuideImportSchema.parse(p.before.guide.content),rulesGuideImportSchema.parse(live.guide.content),i.amendment);
  // Only OLD asset hashes are needed for safe rollback, and snapshot has proven
  // all of them. Missing/corrupt new aliases cannot block recovery of old guide.
  await recordPrivateRollbackIntent(run,nonce,p.rollbackNonceSha,expected,afterSha);
  await restoreR54LearningGuide(tx,p.before.guide as R53GuideRow,live.guide as R53GuideRow);
  const s=await snapshot(tx,p.batch,i);assertSnapshot(s,p.batch.expectedSnapshotSha);verify(s,p.batch,i);return {s,changed:true};
 },{isolationLevel:"Serializable",maxWait:15_000,timeout:600_000});
 await writeIdempotentPrivateReceipt(run,result.changed?"rolled-back.json":"recovery-before-verified.json",{planSha:expected,restoredSha:hash(result.s)});
 return {status:result.changed?"R54_LEARNING_ROLLED_BACK":"R54_LEARNING_BEFORE_STATE_VERIFIED_NO_MUTATION",restoredSha:hash(result.s),privateAliasesRetained:true};
}
