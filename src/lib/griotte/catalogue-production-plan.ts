// R53: pure contracts shared by the explicitly private production operator.
// No DB calls, global credentials or private IDs belong in this module.
import { createHash } from "node:crypto";
import { z } from "zod";
import { canonicalGuideSha } from "./consultation-pin";
import { MAX_PRIVATE_REFERENCE_PDF_BYTES } from "@/lib/validation/rulebook";
import { MAX_PRIVATE_ARCHIVE_BYTES } from "./catalogue-authority";

export const R53_BGG_IDS = [248562, 337627, 358661, 415845, 446893] as const;
export const r53Sha = z.string().regex(/^[a-f0-9]{64}$/);
export const r53Id = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/);
export const r53Revision = z.union([r53Sha,z.literal("absent")]);
export const r53Folder = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/);
const pdfName = z.string().regex(/^[^\x00-\x1f\x7f/\\:]+\.pdf$/i).max(255);
const exactFiles = z.strictObject({
  guide: r53Sha, learning: r53Sha, manifest: r53Sha, sources: r53Sha, archives: r53Sha.optional(),
});
export const r53InputEntry = z.strictObject({
  folder: r53Folder, gameId: r53Id, bggId: z.number().int().positive(),
  guideId: slug, editionText: z.string().min(1).max(500),
  expectedRevision: r53Revision,
  guideSha: r53Sha, files: exactFiles,
});
export const r53Target = z.strictObject({
  // Only the private Docker Compose service; no alternate TCP/IP or URL.
  host:z.literal("postgres"), port:z.literal(5432),
  database:z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),
  username:z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),
  systemId:z.string().regex(/^[0-9]{5,32}$/),
  storageRealpath:z.string().min(1).max(1000),
});
export const r53BackupEvidence = z.strictObject({
  // This evidence must be produced only after a real restore into an isolated DB.
  // The CLI verifies file hashes and exact restored target snapshot, not an asserted
  // success flag. External full-restore verification is an operator prerequisite.
  restoredSnapshotSha:r53Sha,
  dump:z.strictObject({file:z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,150}$/).refine(v=>!v.includes("..")),bytes:z.number().int().positive().max(20*1024**3),sha256:r53Sha}),
  rulebooks:z.strictObject({file:z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,150}$/).refine(v=>!v.includes("..")),bytes:z.number().int().positive().max(20*1024**3),sha256:r53Sha}),
});
const unique=(xs:readonly unknown[])=>new Set(xs).size===xs.length;
export const r53Batch = z.strictObject({
  format:z.literal("r53-production-v1"),
  target:r53Target,
  entries:z.array(r53InputEntry).length(5),
  expectedSnapshotSha:r53Sha,
  backup:r53BackupEvidence,
}).superRefine((m,ctx)=>{
  const bad=(message:string)=>ctx.addIssue({code:"custom",message});
  for(const key of ["folder","gameId","bggId","guideId"] as const)if(!unique(m.entries.map(e=>e[key])))bad("Duplicate batch target");
  if(JSON.stringify(m.entries.map(e=>e.bggId).sort((a,b)=>a-b))!==JSON.stringify(R53_BGG_IDS))bad("Batch must target exactly the approved five identities");
  if(m.entries.filter(e=>!!e.files.archives).length!==1)bad("Exactly one pinned non-paginated archive is required");
  if(m.backup.restoredSnapshotSha!==m.expectedSnapshotSha)bad("Restored snapshot differs");
  if(m.backup.dump.file===m.backup.rulebooks.file)bad("Backup artifacts must be distinct");
});
export const r53Sources = z.strictObject({
  gameId:r53Id,bggId:z.number().int().positive(),
  sources:z.array(z.strictObject({id:slug,gameId:r53Id,filename:pdfName,title:z.string().trim().min(1).max(200),
    sha256:r53Sha,bytes:z.number().int().min(5).max(MAX_PRIVATE_REFERENCE_PDF_BYTES),
    physicalPages:z.number().int().min(1).max(10000),printedPages:z.number().int().min(1).max(10000),
    offset:z.number().int().min(0).max(100),module:slug.nullable()})).min(1).max(20),
  unattached:z.array(z.strictObject({id:slug,reason:z.string().trim().min(1).max(1000)})).max(20),
}).superRefine((m,ctx)=>{
  const bad=(message:string)=>ctx.addIssue({code:"custom",message});
  if(!unique([...m.sources.map(s=>s.id),...m.unattached.map(s=>s.id)]))bad("Duplicate source ID");
  if(!unique(m.sources.map(s=>s.filename.toLowerCase()))||!unique(m.sources.map(s=>s.sha256)))bad("Duplicate source bytes or names");
  if(!m.sources.some(s=>s.gameId===m.gameId&&s.module===null))bad("Missing base source");
  if(m.sources.some(s=>s.gameId!==m.gameId&&!s.module||s.module==="base"||s.offset+s.printedPages>s.physicalPages))bad("Invalid source scope or page mapping");
});
export const r53Archive = z.strictObject({id:slug,gameId:r53Id,kind:z.literal("html-snapshot"),file:z.string().regex(/^[a-z0-9][a-z0-9-]{0,80}\.html$/),title:z.string().min(1).max(500),url:z.string().max(2048).refine(raw=>{try{const u=new URL(raw);return u.protocol==="https:"&&!u.username&&!u.password&&!u.hash&&u.href===raw;}catch{return false;}}),capturedAt:z.iso.date(),sha256:r53Sha,bytes:z.number().int().min(1).max(MAX_PRIVATE_ARCHIVE_BYTES),section:z.string().min(1).max(500)});
export type R53Archive=z.infer<typeof r53Archive>;
export type R53Sources=z.infer<typeof r53Sources>;
export type R53Target=z.infer<typeof r53Target>;
export type R53Batch=z.infer<typeof r53Batch>;
export type R53InputEntry=z.infer<typeof r53InputEntry>;
export function r53Digest(bytes:Uint8Array){return createHash("sha256").update(bytes).digest("hex");}
export function r53ReferenceIdentity(gameId:string,sourceId:string,sha256:string){
  const suffix=canonicalGuideSha(["r53-reference",gameId,sourceId,sha256]);
  return {id:"r53-"+suffix,storedName:"griotte-reference-r53-"+suffix+".pdf"};
}
export function assertR53Environment(env:NodeJS.ProcessEnv,target:R53Target){
  // Separate operator flags prevent accidental invocation of the recipe importer.
  if(env.MPG_R53_PRODUCTION_OPERATOR!=="1"||env.MPG_R53_EXACT_DB_HOST!=="postgres"||
     env.MPG_R51_RECIPE_ONLY!==undefined||env.MPG_R51_OPERATOR_INSTALL!==undefined)
    throw Error("Explicit R53 production operator flags required; recipe flags forbidden.");
  let u:URL;
  try {u=new URL(env.DATABASE_URL??"");}catch{throw Error("Invalid database URL.");}
  if(u.protocol!=="postgresql:"||u.hostname!==target.host||u.port!==String(target.port)||
    u.pathname!=="/"+target.database||u.username!==target.username||!u.password||u.hash||
    Array.from(u.searchParams.keys()).some(k=>k!=="schema")||
    u.searchParams.getAll("schema").length>1||(u.searchParams.has("schema")&&u.searchParams.get("schema")!=="public"))
      throw Error("Database URL differs from the exact approved private target.");
  if(env.MPG_R53_EXPECT_SYSTEM_ID!==target.systemId||env.RULEBOOKS_DIR!==target.storageRealpath)
    throw Error("Explicit database system identity and private storage required.");
}
export function assertGuestStepsPreserved(guestCode:string|null,steps:readonly string[],candidate:{
  premierePartie?:{etapes:readonly {id:string}[]}
}){
  if(guestCode!==null&&!candidate.premierePartie)throw Error("Candidate removes an existing guest parcours.");
  const newSteps=new Set(candidate.premierePartie?.etapes.map(e=>e.id)??[]);
  if(steps.some(id=>!newSteps.has(id)))throw Error("Candidate does not contain existing guest steps.");
}
export function assertR53Snapshot(expected:string,actual:unknown){
  if(!r53Sha.safeParse(expected).success||canonicalGuideSha(actual)!==expected)throw Error("Database snapshot changed or backup differs.");
}
