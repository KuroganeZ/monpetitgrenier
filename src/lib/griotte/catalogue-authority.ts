/** R51 prototype: operator-pinned, multisource documentary authority.
 * No discovery by name, no authority from a client-supplied digest, no rules text.
 * Legacy Root/Arcs/Eclipse/Eternal paths remain separate. */
import {z} from "zod";
import {canonicalGuideSha, CONSULTATION_REGISTRY} from "./consultation-pin";
import {authorizeQualificationPack, qualificationGuideValid, qualifiedFragments, qualificationGate, qualificationNavigation, validQualificationFacts, type AuthorizedPack} from "./qualification-pack";
import type {RulesGuide} from "@/lib/validation/rules-guide";
import {MAX_PRIVATE_REFERENCE_PDF_BYTES} from "@/lib/validation/rulebook";
import {blockTexts} from "@/lib/validation/rules-guide-values";
import {CATALOGUE_QUERY_MAX,LEGACY_EXACT_QUERY_MAX,rankQualifiedNavigation,type QualifiedNavigationCandidate} from "./qualified-navigation";
const id=z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const slug=z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/);
const sha=z.string().regex(/^[a-f0-9]{64}$/);
const label=z.string().trim().min(1).max(500);
const source=z.strictObject({id:slug,gameId:id,module:slug.nullable(),rulebookId:id,sha256:sha,bytes:z.number().int().min(1).max(MAX_PRIVATE_REFERENCE_PDF_BYTES),title:label,printedPages:z.number().int().min(1).max(10000),physicalPages:z.number().int().min(1).max(10000),offset:z.number().int().min(0).max(100)});
// A captured web page is an archival reference, never a synthetic page-number proof.
// The snapshot is pinned out of band and never rendered or returned to the browser.
export const MAX_PRIVATE_ARCHIVE_BYTES=2*1024*1024;
const officialUrl=z.string().max(2048).refine(raw=>{try{const u=new URL(raw);return u.protocol==="https:"&&!u.username&&!u.password&&!u.hash&&u.href===raw;}catch{return false;}},"Invalid canonical HTTPS source URL");
const htmlArchive=z.strictObject({id:slug,gameId:id,kind:z.literal("html-snapshot"),file:z.string().regex(/^[a-z0-9][a-z0-9-]{0,80}\.html$/),title:label,url:officialUrl,capturedAt:z.iso.date(),sha256:sha,bytes:z.number().int().min(1).max(MAX_PRIVATE_ARCHIVE_BYTES),section:label});
const prompt=z.strictObject({key:z.string().regex(/^(?:profil|joueurs|mode|palier|setup-method|(?:module|faction|card):[a-z0-9][a-z0-9-]{0,99})$/),label:label,help:label,options:z.array(z.strictObject({value:slug,label:label})).max(100).optional()});
const entry=z.strictObject({gameId:id,bggId:z.number().int().positive(),guideId:slug,edition:slug,editionText:label,guideSha:sha,packFile:z.string().regex(/^[a-z0-9][a-z0-9-]{0,80}\.json$/),packSha:sha,prompts:z.array(prompt).max(100),sources:z.array(source).min(1).max(20),archives:z.array(htmlArchive).max(8).optional()});
const legacyBgg=new Set<number>(Object.values(CONSULTATION_REGISTRY).map(x=>x.bggId));
const legacyGuides=new Set<string>(Object.values(CONSULTATION_REGISTRY).map(x=>x.guideId));
const unique=(xs:readonly unknown[])=>new Set(xs).size===xs.length;
export const catalogueManifestSchema=z.strictObject({format:z.literal("catalogue-authority-v1"),ownerId:id,entries:z.array(entry).min(1).max(100)}).superRefine((m,ctx)=>{
 const bad=(message:string)=>ctx.addIssue({code:"custom",message});
 for(const field of ["gameId","bggId","guideId","edition","packFile"] as const)if(!unique(m.entries.map(e=>e[field])))bad("Duplicate registered identity");
 if(!unique(m.entries.flatMap(e=>e.sources.map(s=>s.rulebookId))))bad("Duplicate rulebook binding");
 if(!unique(m.entries.flatMap(e=>(e.archives??[]).map(s=>s.file))))bad("Duplicate archive file");
 for(const e of m.entries){
  if(legacyBgg.has(e.bggId)||legacyGuides.has(e.guideId))bad("Legacy family cannot be repinned");
  if(!unique(e.prompts.map(p=>p.key)))bad("Duplicate context prompt");
  const archives=e.archives??[];
  if(!unique([...e.sources,...archives].map(s=>s.id))||!unique([...e.sources,...archives].map(s=>s.sha256)))bad("Duplicate source");
  if(archives.some(s=>s.gameId!==e.gameId))bad("Archive must belong to registered base game");
  if(!e.sources.some(s=>s.gameId===e.gameId&&s.module===null))bad("Missing base-game shared source");
  if(e.sources.some(s=>s.gameId!==e.gameId&&s.module===null||s.module==="base"))bad("Unscoped extension source");
  if(e.sources.some(s=>s.printedPages+s.offset>s.physicalPages))bad("Invalid page mapping");
 }
});
export type CatalogueManifest=z.infer<typeof catalogueManifestSchema>;
export type CatalogueEntry=CatalogueManifest["entries"][number];
const authorities=new WeakSet<object>();
declare const authorized:unique symbol;
export type ApprovedCatalogue=CatalogueManifest&{readonly [authorized]:true};
function freeze<T>(x:T):T{if(x&&typeof x==="object"){Object.values(x).forEach(freeze);Object.freeze(x);}return x;}
/** Caller must supply the server's env-pinned digest, never a request digest. */
export function approveCatalogue(raw:unknown,expectedSha:unknown,ownerId:string):ApprovedCatalogue|null{
 if(!sha.safeParse(expectedSha).success)return null;
 const p=catalogueManifestSchema.safeParse(raw);if(!p.success||p.data.ownerId!==ownerId||canonicalGuideSha(p.data)!==expectedSha)return null;
 try{if(canonicalGuideSha(raw)!==expectedSha)return null;}catch{return null;}
 const a=freeze(p.data);authorities.add(a);return a as ApprovedCatalogue;
}
export function catalogueEntry(a:ApprovedCatalogue,gameId:string):CatalogueEntry|null{
 return authorities.has(a)?a.entries.find(e=>e.gameId===gameId)??null:null;
}
export type LiveCatalogueIdentity={gameId:string;bggId:number|null;parentGameId:string|null;parted:boolean;protected:boolean;guideRevision:string;guide:RulesGuide};
/** Receipts originate solely from the server's no-follow, hash-verified rulebook reader.
 * The row binding includes family membership; extension docs cannot be substituted across games. */
export type BookReceipt={id:string;gameId:string;parentGameId:string|null;parted:boolean;protected:boolean;sha256:string;bytes:number};
export type ArchiveReceipt={id:string;gameId:string;sha256:string;bytes:number};
export type CatalogueScope={readonly entry:CatalogueEntry;readonly guide:RulesGuide;readonly pack:AuthorizedPack;readonly revision:string};
const scopes=new WeakSet<object>();
export function bindCatalogueScope(a:ApprovedCatalogue,live:LiveCatalogueIdentity,rawPack:unknown,books:readonly BookReceipt[],archives:readonly ArchiveReceipt[]=[]):CatalogueScope|null{
 const e=catalogueEntry(a,live.gameId);if(!e||live.bggId!==e.bggId||live.parentGameId!==null||live.parted||live.protected||!sha.safeParse(live.guideRevision).success)return null;
 if(live.guide.formatVersion!=="3"||live.guide.jeu.id!==e.guideId||live.guide.jeu.editionConnue!==e.editionText||canonicalGuideSha(live.guide)!==e.guideSha)return null;
 if(books.length!==e.sources.length||!unique(books.map(b=>b.id))||!e.sources.every(s=>books.some(b=>b.id===s.rulebookId&&b.gameId===s.gameId&&b.sha256===s.sha256&&b.bytes===s.bytes&&!b.parted&&!b.protected&&(b.gameId===e.gameId?b.parentGameId===null:b.parentGameId===e.gameId))))return null;
 const expectedArchives=e.archives??[];
 if(archives.length!==expectedArchives.length||!unique(archives.map(a=>a.id))||!expectedArchives.every(a=>archives.some(r=>r.id===a.id&&r.gameId===a.gameId&&r.sha256===a.sha256&&r.bytes===a.bytes)&&live.guide.sources.some(d=>d.id===a.id&&d.titre===a.title&&d.fichier===a.url&&d.pages===undefined)))return null;
 const p=authorizeQualificationPack(rawPack,{edition:e.edition,gameBggId:e.bggId,guideId:e.guideId,guideSha:e.guideSha,packSha:e.packSha,sources:e.sources.map(s=>({id:s.id,sha256:s.sha256}))});
 if(!p||!p.sources.every(s=>e.sources.some(x=>x.id===s.id&&x.title===s.title&&x.printedPages===s.printedPages&&x.physicalPages===s.physicalPages&&x.offset===s.offset))||!qualificationGuideValid(p,live.guide))return null;
 // Every proof from an extension-specific source demands an explicit module
 // observation even when the target fiche belongs to base. Do not rely on a
 // filename or on the editorial author remembering the extra gate.
 const sourceScopes=new Map(e.sources.map(s=>[s.id,s.module]));
 if(e.prompts.length!==p.context.length||!p.context.every(c=>e.prompts.some(m=>m.key===c.key&&(c.kind==="enum"?!!m.options&&unique(m.options.map(x=>x.value))&&m.options.length===c.values.length&&m.options.every(x=>c.values.includes(x.value)):m.options===undefined))))return null;
 if(e.sources.some(s=>s.module!==null&&(!p.modules.includes(s.module)||!p.context.some(c=>c.key===`module:${s.module}`&&c.kind==="boolean"))))return null;
 for(const c of p.cards.filter(c=>c.review.status==="reviewed")){
  const ids=new Set(c.fragments.flatMap(f=>f.anchors));
  for(const anchor of p.anchors.filter(a=>ids.has(a.id))){
   const mod=sourceScopes.get(anchor.sourceId);if(mod!==null&&mod!==undefined&&![...p.globalRequires,...c.requires].some(r=>r.key===`module:${mod}`&&r.values.length===1&&r.values[0]===true))return null;
  }
 }
 const scope=freeze({entry:e,guide:structuredClone(live.guide),pack:p,revision:canonicalGuideSha({manifest:canonicalGuideSha(a),guideRevision:live.guideRevision,gameId:e.gameId,packSha:e.packSha})});scopes.add(scope);return scope;
}
const blocked=()=>({status:"blocked" as const});
/** Pure projection; pending, unknown, contradictory, spoiler or mismatched context never returns a body/title. */
export function catalogueArticle(scope:CatalogueScope,revision:string,cardId:string,facts:unknown){
 if(!scopes.has(scope))return blocked();
 if(scope.revision!==revision)return {status:"changed" as const};
 const {pack,guide,entry}=scope;
 if(!validQualificationFacts(pack,facts))return blocked();
 const c=pack.cards.find(c=>c.id===cardId);if(!c||c.review.status!=="reviewed")return blocked();
 const gate=qualificationGate(pack,cardId,facts);if(gate.state!=="compatible")return {status:"withheld" as const,gate};
 const fragments=qualifiedFragments(pack,cardId,facts,guide);if(!fragments)return blocked();
 const f=guide.fiches.find(x=>x.id===cardId);if(!f||f.spoiler)return blocked();
 const anchors=new Set(fragments.flatMap(x=>x.fragment.anchors));
 const proof=pack.anchors.filter(x=>anchors.has(x.id)).map(a=>{const s=pack.sources.find(s=>s.id===a.sourceId)!;return {anchorId:a.id,doc:s.title,section:a.section+(a.subclause?" · "+a.subclause:""),pages:a.pages,pdfPages:a.pages.map(n=>n+s.offset),sha256:s.sha256,packSha:entry.packSha,revision:scope.revision};});
 if(!proof.length)return blocked();
 return {status:"article" as const,revision:scope.revision,id:f.id,title:c.pvIsolation?.projectionTitle??c.scopeTitle?.title??f.titre,partial:c.fragments.length!==f.essentiel.length+f.detail.length||!!c.pvIsolation,body:{essentiel:fragments.filter(x=>x.fragment.level==="essentiel").sort((a,b)=>a.fragment.index-b.fragment.index).map(x=>x.block),detail:fragments.filter(x=>x.fragment.level==="detail").sort((a,b)=>a.fragment.index-b.fragment.index).map(x=>x.block)},links:qualificationNavigation(pack,cardId,facts,guide).map(id=>{const target=pack.cards.find(c=>c.id===id)!;const tf=guide.fiches.find(f=>f.id===id)!;return {id,title:target.pvIsolation?.projectionTitle??target.scopeTitle?.title??tf.titre};}),proof};
}

const normalize=(s:string)=>s.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase();
function contextPrompt(scope:CatalogueScope,key:string){
 const d=scope.pack.context.find(c=>c.key===key),p=scope.entry.prompts.find(p=>p.key===key);
 if(!d||!p||d.kind==="legacy-slug")return null;
 const input=d.kind==="enum"?{kind:"enum" as const,options:p.options!}:d.kind==="integer"?{kind:"integer" as const,min:d.min,max:d.max}:{kind:"boolean" as const};
 return {key:p.key,label:p.label,help:p.help,input};
}
/** Catalogue may use titles as candidate routing hints but never returns an
 * unqualified title/body; the only additional information is an explicit
 * reviewed context question in the historical literal route. The approximate
 * route searches only compatible bodies. */
export function catalogueBrowse(scope:CatalogueScope,query:string,facts:unknown){
 if(!scopes.has(scope)||typeof query!=="string"||query.length>CATALOGUE_QUERY_MAX||!validQualificationFacts(scope.pack,facts))return blocked();
 const tokens=normalize(query.trim()).split(/\s+/).filter(Boolean);
 // Preserve the previously admitted literal route, including its context prompt,
 // only in its original size envelope. Longer questions never inspect an
 // unknown/incompatible projection or select a prompt from its content.
 const match=(s:string)=>tokens.every(t=>normalize(s).includes(t));
 const items:{id:string;title:string;theme:string;partial:boolean}[]=[];
 let missing:string|undefined;
 for(const c of scope.pack.cards){
  if(c.review.status!=="reviewed")continue;
  const f=scope.guide.fiches.find(f=>f.id===c.id);if(!f||f.spoiler)continue;
  const title=c.pvIsolation?.projectionTitle??c.scopeTitle?.title??f.titre;
  // Bind already ran qualificationGuideValid for every reviewed card, and
  // froze this exact guide and pack. Search only their signed locators. Avoid
  // re-hashing the entire guide for every candidate on the NAS. This is a
  // navigation hint, never a proof or answer; article still rechecks the full
  // qualifiedFragments contract. A context-only prompt may be selected by a
  // matching reviewed fragment, but no title/text/count of withheld cards is
  // returned. Protected families and spoiler cards never reach this loop.
  const matched=query.length<=LEGACY_EXACT_QUERY_MAX&&match([title,...c.fragments.flatMap(fr=>blockTexts(f[fr.level][fr.index]))].join(" "));
  if(!matched)continue;
  const gate=qualificationGate(scope.pack,c.id,facts);
  if(gate.state==="inconnu"){missing??=gate.missing[0];continue;}
  if(gate.state!=="compatible")continue;
  items.push({id:c.id,title,theme:scope.guide.categories.find(x=>x.id===c.theme)!.titre,partial:c.fragments.length!==f.essentiel.length+f.detail.length||!!c.pvIsolation});
 }
 const prompt=missing?contextPrompt(scope,missing):null;
 let approximate=false;
 // Do not replace an exact result, a context question, or an empty browse.
 // In particular do not inspect unknown/incompatible/spoiler content even
 // for token statistics. The original exact search above is unchanged.
 if(tokens.length&&!items.length&&!missing&&!prompt){
  const candidates:QualifiedNavigationCandidate[]=[];
  const metadata=new Map<string,(typeof items)[number]>();
  for(const c of scope.pack.cards){
   if(c.review.status!=="reviewed"||qualificationGate(scope.pack,c.id,facts).state!=="compatible")continue;
   const f=scope.guide.fiches.find(f=>f.id===c.id);if(!f||f.spoiler)continue;
   const title=c.pvIsolation?.projectionTitle??c.scopeTitle?.title??f.titre;
   const fragments=c.fragments.flatMap(fr=>blockTexts(f[fr.level][fr.index]));
   candidates.push({id:c.id,title,fragments});
   metadata.set(c.id,{id:c.id,title,theme:scope.guide.categories.find(x=>x.id===c.theme)!.titre,partial:c.fragments.length!==f.essentiel.length+f.detail.length||!!c.pvIsolation});
  }
  for(const id of rankQualifiedNavigation(query,candidates)){const m=metadata.get(id);if(m)items.push(m);}
  approximate=items.length>0;
 }
 return {status:"catalogue" as const,revision:scope.revision,items,prompt,...(approximate?{approximate:true as const}:{}),...(scope.entry.archives?.length?{archives:scope.entry.archives.map(a=>({id:a.id,title:a.title,url:a.url,capturedAt:a.capturedAt,section:a.section,status:"archive-only" as const}))}:{})};
}
export function catalogueMissingPrompt(scope:CatalogueScope,article:ReturnType<typeof catalogueArticle>){
 return scopes.has(scope)&&article.status==="withheld"&&article.gate.state==="inconnu"?contextPrompt(scope,article.gate.missing[0]):null;
}
