import "server-only";
import path from "node:path";
import {constants} from "node:fs";
import {createHash} from "node:crypto";
import {lstat,open,realpath} from "node:fs/promises";
import {db} from "@/lib/db";
import {canonicalGuideSha} from "@/lib/griotte/consultation-pin";
import {approveCatalogue,catalogueEntry,bindCatalogueScope,type BookReceipt,type ArchiveReceipt,type CatalogueScope,MAX_PRIVATE_ARCHIVE_BYTES} from "@/lib/griotte/catalogue-authority";
import {getRulesGuideWithConsultationRevision} from "@/server/rules-guide";
import {verifyRulebookForConsultation} from "@/server/rulebooks";
import {rawRulesFamilyProtected} from "@/server/griotte-raw-quarantine";

// Private operator data only. This candidate is not wired to any public API.
// A request cannot choose a path, supply a digest or self-register a guide.
export const catalogueAuthorityEnabled=()=>process.env.MPG_GRIOTTE_CATALOGUE_AUTHORITY==="1";
async function readPrivateBytes(directory:string,name:string,max:number,ext:"json"|"html"):Promise<Buffer>{
 if(!(ext==="json"?/^[a-z0-9][a-z0-9-]{0,80}\.json$/:/^[a-z0-9][a-z0-9-]{0,80}\.html$/).test(name)||typeof constants.O_NOFOLLOW!=="number")throw Error("invalid private filename");
 const target=path.join(/* turbopackIgnore: true */directory,name);
 const before=await lstat(target);
 if(!before.isFile()||before.isSymbolicLink()||before.size<1||before.size>max||path.dirname(await realpath(target))!==directory)throw Error("invalid private metadata");
 const fd=await open(target,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const first=await fd.stat();if(!first.isFile()||first.dev!==before.dev||first.ino!==before.ino||first.size!==before.size)throw Error("changed private file");
  const bytes=Buffer.alloc(first.size);let offset=0;
  while(offset<bytes.length){const {bytesRead}=await fd.read(bytes,offset,bytes.length-offset,offset);if(!bytesRead)throw Error("truncated private file");offset+=bytesRead;}
  const after=await fd.stat(),latest=await lstat(target);
  if(!after.isFile()||!latest.isFile()||latest.isSymbolicLink()||after.dev!==first.dev||after.ino!==first.ino||after.size!==first.size||after.mtimeMs!==first.mtimeMs||after.ctimeMs!==first.ctimeMs||latest.dev!==after.dev||latest.ino!==after.ino||latest.size!==after.size||latest.mtimeMs!==after.mtimeMs||latest.ctimeMs!==after.ctimeMs)throw Error("changed private file");
  return bytes;
 }finally{await fd.close();}
}
async function readInDirectory(directory:string,name:string,max:number):Promise<unknown>{
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await readPrivateBytes(directory,name,max,"json")));
}
async function identity(id:string){return db.game.findUnique({where:{id},select:{id:true,bggId:true,parentGameId:true,partedAt:true}});}
export async function catalogueScope(ownerId:string,gameId:string):Promise<CatalogueScope|null>{
 try{
  if(!catalogueAuthorityEnabled()||!ownerId||!gameId||!process.env.MPG_GRIOTTE_CATALOGUE_DIR)return null;
  const directory=await realpath(process.env.MPG_GRIOTTE_CATALOGUE_DIR);
  const digest=process.env.MPG_GRIOTTE_CATALOGUE_MANIFEST_SHA;
  const a=approveCatalogue(await readInDirectory(directory,"catalogue.json",1_000_000),digest,ownerId);if(!a)return null;
  const entry=catalogueEntry(a,gameId);if(!entry||!await db.user.findUnique({where:{id:ownerId},select:{id:true}})||await rawRulesFamilyProtected(gameId))return null;
  const row=await identity(gameId);if(!row||row.bggId!==entry.bggId||row.parentGameId!==null||row.partedAt!==null)return null;
  const stored=await getRulesGuideWithConsultationRevision(gameId);if(!stored||canonicalGuideSha(stored.guide)!==entry.guideSha)return null;
  const rawPack=await readInDirectory(directory,entry.packFile,2*1024*1024);
  const books:BookReceipt[]=[];
  for(const s of entry.sources){
   const game=await identity(s.gameId);if(!game||game.partedAt!==null||await rawRulesFamilyProtected(s.gameId)||(game.id===gameId?game.parentGameId!==null:game.parentGameId!==gameId))return null;
   const receipt=await verifyRulebookForConsultation(s.gameId,s.rulebookId,s.sha256,s.bytes);if(!receipt)return null;
   books.push({id:receipt.id,gameId:game.id,parentGameId:game.parentGameId,parted:false,protected:false,sha256:receipt.sha256,bytes:s.bytes});
  }
  const archives:ArchiveReceipt[]=[];
  for(const archive of entry.archives??[]){
   const bytes=await readPrivateBytes(directory,archive.file,MAX_PRIVATE_ARCHIVE_BYTES,"html");
   if(bytes.length!==archive.bytes||createHash("sha256").update(bytes).digest("hex")!==archive.sha256)return null;
   archives.push({id:archive.id,gameId:archive.gameId,sha256:archive.sha256,bytes:bytes.length});
  }
  // Recheck identity/family and guide/manifest revision after all source reads.
  const current=await getRulesGuideWithConsultationRevision(gameId),again=approveCatalogue(await readInDirectory(directory,"catalogue.json",1_000_000),process.env.MPG_GRIOTTE_CATALOGUE_MANIFEST_SHA,ownerId);
  if(!current||current.revision!==stored.revision||!again||canonicalGuideSha(again)!==canonicalGuideSha(a)||!catalogueAuthorityEnabled()||await realpath(process.env.MPG_GRIOTTE_CATALOGUE_DIR??"")!==directory)return null;
  const now=await identity(gameId);if(!now||now.bggId!==row.bggId||now.parentGameId!==null||now.partedAt!==null||await rawRulesFamilyProtected(gameId)||!await db.user.findUnique({where:{id:ownerId},select:{id:true}}))return null;
  for(const b of books){const current=await identity(b.gameId);if(!current||current.partedAt!==null||current.parentGameId!==b.parentGameId||await rawRulesFamilyProtected(b.gameId))return null;}
  return bindCatalogueScope(a,{gameId:row.id,bggId:row.bggId,parentGameId:row.parentGameId,parted:false,protected:false,guideRevision:stored.revision,guide:stored.guide},rawPack,books,archives);
 }catch{return null;}
}

// A cheap navigation hint only. The page/API still proves all sources before
// labelling content verified. No dossier or rule content leaves here.
export async function catalogueRegistered(ownerId:string,gameId:string):Promise<boolean>{
 try{
  if(!catalogueAuthorityEnabled()||!ownerId||!gameId||!process.env.MPG_GRIOTTE_CATALOGUE_DIR)return false;
  const dir=await realpath(process.env.MPG_GRIOTTE_CATALOGUE_DIR);
  const a=approveCatalogue(await readInDirectory(dir,"catalogue.json",1_000_000),process.env.MPG_GRIOTTE_CATALOGUE_MANIFEST_SHA,ownerId);
  if(!a)return false;
  const e=catalogueEntry(a,gameId);if(!e)return false;
  const row=await identity(gameId);return !!row&&row.bggId===e.bggId&&row.parentGameId===null&&row.partedAt===null&&!!await db.user.findUnique({where:{id:ownerId},select:{id:true}})&&!await rawRulesFamilyProtected(gameId);
 }catch{return false;}
}
