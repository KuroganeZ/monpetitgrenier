/**
 * R44 — qualification is an authority, not a document inventory.
 * A guide can contain many more cards than a qualification pack. Only a
 * verified, explicitly approved pack can grant permission to read fragments.
 * This module contains no rule text or private data.
 */
import { z } from "zod";
import { canonicalGuideSha, type ConsultationPin } from "./consultation-pin";
import { matchDependencies, type Declared, type FactKey, type Gate, type Value } from "./consultation-policy";
import type { GuideFiche, RulesGuide } from "@/lib/validation/rules-guide";
import { moduleOfFiche } from "@/lib/rules-guide/navigation";
import { blockTexts, INLINE_LINK_RE } from "@/lib/validation/rules-guide-values";
import { splitLead } from "@/lib/rules-guide/inline";

const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/);
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const label = z.string().min(1).max(500).refine(s=>s.trim().length>0);
const key = z.string().regex(/^(?:profil|joueurs|mode|palier|setup-method|(?:module|faction|card):[a-z0-9][a-z0-9-]{0,99})$/);
const value = z.union([z.boolean(), z.number().int().safe(), z.string().min(1).max(100)]);
const unique = <T>(xs: readonly T[]) => new Set(xs).size === xs.length;
const context = z.discriminatedUnion("kind", [
  z.strictObject({ key, kind: z.literal("boolean") }),
  z.strictObject({ key, kind: z.literal("integer"), min: z.number().int().safe(), max: z.number().int().safe() }),
  z.strictObject({ key, kind: z.literal("enum"), values: z.array(z.string().regex(/^[a-z0-9-]{1,100}$/)).min(1).max(100) }),
  // The old wire contract accepted a bounded palier slug. Never allow this
  // broad compatibility type in a new reviewed qualification.
  z.strictObject({ key: z.literal("palier"), kind: z.literal("legacy-slug") }),
]);
const requirement = z.strictObject({key, values:z.array(value).min(1).max(100)});
const source = z.strictObject({
  id, sha256:hash, title:label, printedPages:z.number().int().min(1).max(10_000),
  physicalPages:z.number().int().min(1).max(10_000), offset:z.number().int().min(0).max(100),
});
const anchor = z.strictObject({
  id, sourceId:id, section:label, subclause:label.optional(),
  pages:z.array(z.number().int().min(1).max(10_000)).min(1).max(30),
  precision:z.enum(["atomic","legacy-reference"]),
});
const fragment = z.strictObject({
  level:z.enum(["essentiel","detail"]), index:z.number().int().min(0).max(999),
  sha256:hash, anchors:z.array(id).min(1).max(50),
});
const link = z.strictObject({target:id, kind:z.enum(["normative","navigation"])});
// R46C: an unresolved point never becomes globally resolved. This matrix
// qualifies an exact projection only, with a separate semantic review.
const locator=z.strictObject({level:z.enum(["essentiel","detail"]),index:z.number().int().min(0).max(999),sha256:hash});
// A title is only a visible label for an already signed projected paragraph.
// It never grants authority or resolves an outstanding PV.
const scopeTitle=z.strictObject({title:z.string().min(2).max(100).refine(s=>s.trim()===s&&!/[\[\]<>*=]/.test(s)),fragment:locator});
const pvExclusion=z.strictObject({
  pointId:id,pointSha:hash,fragment:locator,
  disposition:z.enum(["outside-selected-clause","unavailable-value-not-claimed"]),
  affected:z.array(locator).max(100),
  justification:z.string().min(12).max(500).refine(s=>s.trim()===s),
  boundary:z.string().min(12).max(500).refine(s=>s.trim()===s&&!/[\[\]<>*]/.test(s)),
  anchors:z.array(id).min(1).max(50),
  // These support the exclusion rationale, not the projected rule itself.
  // Kept private: their text is never injected into the article's proof/body.
  pointAnchors:z.array(z.strictObject({sourceId:id,section:label,subclause:label.optional(),pages:z.array(z.number().int().min(1).max(10_000)).min(1).max(30)})).min(1).max(30),
});
const pvIsolation=z.strictObject({
  parentSha:hash,projectionTitle:z.string().min(2).max(100).refine(s=>s.trim()===s&&!/[\[\]<>*]/.test(s)),titleFragment:locator,
  exclusions:z.array(pvExclusion).min(1).max(512),
  statementSha:hash,
  // PENDING may have the exact proposed matrix without claiming a review.
  // The trusted operator must verify the separate scope review signs the
  // statementSha before a reviewed pack is admitted.
  scopeReviewSha:hash.optional(),
  scopeReviewStatementSha:hash.optional(),
});

const review = z.discriminatedUnion("status", [
  z.strictObject({status:z.literal("legacy-h24")}),
  z.strictObject({status:z.literal("pending")}),
  z.strictObject({status:z.literal("blocked"), reason:label}),
  // IDs identify separate evidence artifacts, not statements supplied by the
  // requester. The trusted external pack digest is still mandatory.
  z.strictObject({status:z.literal("reviewed"), reviewSha:hash, devSha:hash, holdoutSha:hash}),
]);
const card = z.strictObject({
  id, theme:id, module:id, faction:id.optional(),
  review, anchors:z.array(id).max(50), fragments:z.array(fragment).max(100),
  pvIsolation:pvIsolation.optional(),scopeTitle:scopeTitle.optional(),
  requires:z.array(requirement).max(100), links:z.array(link).max(100),
});
const shape = z.strictObject({
  format:z.enum(["legacy-h24","qualification-v1"]),
  edition:id, guideId:id, gameBggId:z.number().int().positive(),
  guideSha:hash, sources:z.array(source).min(1).max(20),
  context:z.array(context).max(100), globalRequires:z.array(requirement).max(100),
  modules:z.array(id).min(1).max(100), factions:z.array(z.strictObject({id,module:id})).max(100),
  anchors:z.array(anchor).max(5000), cards:z.array(card).max(512),
});
type Shape=z.infer<typeof shape>;
type Context=z.infer<typeof context>;
type Card=z.infer<typeof card>;
type Locator=z.infer<typeof locator>;
type Isolation=z.infer<typeof pvIsolation>;
const coord=(l:Locator)=>l.level+":"+l.index;
const sameLocator=(a:Locator,b:Locator)=>coord(a)===coord(b)&&a.sha256===b.sha256;
const firstRendered=(c:Card)=>[...c.fragments].sort((a,b)=>a.level===b.level?a.index-b.index:a.level==="essentiel"?-1:1)[0];
export function pvIsolationStatementSha(scope:Pick<Isolation,"parentSha"|"projectionTitle"|"titleFragment"|"exclusions">):string{
  return canonicalGuideSha({parentSha:scope.parentSha,projectionTitle:scope.projectionTitle,titleFragment:scope.titleFragment,exclusions:scope.exclusions});
}
export type QualificationPack=Shape;
export type QualificationCard=Card;

// Standard faction instructions and the global advanced card procedure are
// distinct. A shared suffix must never turn the latter into a faction setup.
// Resolve faction identity from the pinned guide, not from caller facts.
export function rootSetupQualificationValid(pack:Pick<QualificationPack,"cards"|"context"|"globalRequires">,guide:Pick<RulesGuide,"fiches"|"categories">):boolean{
  const reviewed=pack.cards.filter(c=>c.review.status==="reviewed");
  const factionSetups=reviewed.filter(c=>c.id.endsWith("-mise-en-place")&&guide.categories.some(category=>category.faction&&category.id===guide.fiches.find(f=>f.id===c.id)?.cat));
  const advancedCards=reviewed.find(c=>c.id==="cartes-de-mise-en-place");
  if(!factionSetups.length&&!advancedCards)return true;
  if(!pack.context.some(c=>c.key==="setup-method"&&c.kind==="enum"&&c.values.includes("standard")&&c.values.includes("cards")))return false;
  const requiresExactly=(c:Card,key:string,value:string)=>[...pack.globalRequires,...c.requires].some(r=>r.key===key&&r.values.length===1&&r.values[0]===value);
  return factionSetups.every(c=>requiresExactly(c,"setup-method","standard"))&&
    (!advancedCards||(requiresExactly(advancedCards,"setup-method","cards")&&requiresExactly(advancedCards,"mode","alternate")));
}

function permits(def:Context, input:unknown, unknownAllowed:boolean): boolean {
  if(input==="unknown")return unknownAllowed;
  if(def.kind==="boolean")return typeof input==="boolean";
  if(def.kind==="integer")return typeof input==="number"&&Number.isSafeInteger(input)&&input>=def.min&&input<=def.max;
  if(def.kind==="enum")return typeof input==="string"&&def.values.includes(input);
  return typeof input==="string"&&/^[a-z0-9-]{1,30}$/.test(input);
}
function checkShape(p:Shape):string|null {
  const sources=new Map(p.sources.map(s=>[s.id,s]));
  const contexts=new Map(p.context.map(d=>[d.key,d]));
  const anchors=new Map(p.anchors.map(a=>[a.id,a]));
  const cards=new Map(p.cards.map(c=>[c.id,c]));
  const factions=new Map(p.factions.map(f=>[f.id,f.module]));
  if(sources.size!==p.sources.length||contexts.size!==p.context.length||anchors.size!==p.anchors.length||
    cards.size!==p.cards.length||factions.size!==p.factions.length||!unique(p.modules))return "duplicate identity";
  if(p.sources.some(s=>s.offset+s.printedPages>s.physicalPages)||!p.modules.includes("base"))return "source/module bounds";
  if(p.factions.some(f=>!p.modules.includes(f.module)))return "unknown faction module";
  for(const d of p.context){
    if(d.kind==="integer"&&d.min>d.max)return "invalid integer domain";
    if(d.key==="joueurs"&&(d.kind!=="integer"||d.min<1||d.max>100))return "invalid player domain";
    if(d.key==="profil"&&d.kind!=="boolean")return "invalid profile domain";
    if(d.key==="mode"&&d.kind!=="enum")return "invalid mode domain";
    if(d.key==="setup-method"&&(d.kind!=="enum"||d.values.some(v=>!["standard","cards"].includes(v))))return "invalid setup method domain";
    if(d.key==="palier"&&d.kind!=="enum"&&d.kind!=="legacy-slug")return "invalid level domain";
    if(d.kind==="enum"&&(!unique(d.values)||d.values.includes("unknown")))return "invalid enum domain";
    if(d.kind==="legacy-slug"&&p.format!=="legacy-h24")return "legacy domain in new pack";
    if(d.key.startsWith("module:")&&(!p.modules.includes(d.key.slice(7))||d.kind!=="boolean"||p.format==="qualification-v1"&&d.key==="module:base"))return "foreign or implicit base module";
    if(d.key.startsWith("faction:")&&(!factions.has(d.key.slice(8))||d.kind!=="boolean"))return "foreign faction";
    if(d.key.startsWith("card:")&&(!cards.has(d.key.slice(5))||d.kind!=="boolean"))return "foreign card observation";
  }
  for(const a of p.anchors){
    const s=sources.get(a.sourceId);
    if(!s||!unique(a.pages)||a.pages.some(n=>n>s.printedPages)||p.format==="qualification-v1"&&a.precision!=="atomic")return "anchor outside authority";
  }
  function validRequirements(rs:Shape["globalRequires"]){
    return unique(rs.map(r=>r.key))&&rs.every(r=>{
      const d=contexts.get(r.key);return !!d&&unique(r.values)&&r.values.every(v=>permits(d,v,false));
    });
  }
  if(!validRequirements(p.globalRequires))return "invalid global requirement";
  for(const c of p.cards){
    if(!p.modules.includes(c.module)||c.faction&&factions.get(c.faction)!==c.module)return "foreign card scope";
    if(!unique(c.anchors)||c.anchors.some(a=>!anchors.has(a))||!validRequirements(c.requires))return "invalid card authority";
    if(!unique(c.fragments.map(f=>f.level+":"+f.index))||c.fragments.some(f=>!unique(f.anchors)||f.anchors.some(a=>!c.anchors.includes(a))))return "invalid fragment authority";
    if(!unique(c.links.map(l=>l.target))||c.links.some(l=>!cards.has(l.target)))return "undeclared link";
    if(c.scopeTitle){
      const first=firstRendered(c);
      if(p.format!=="qualification-v1"||c.pvIsolation||!["pending","reviewed"].includes(c.review.status)||!first||!sameLocator(first,c.scopeTitle.fragment)||!sameLocator(c.fragments[0],c.scopeTitle.fragment))return "invalid scope title locator";
    }
    if(c.pvIsolation){
      const iso=c.pvIsolation;
      if(p.format!=="qualification-v1"||c.links.length||pvIsolationStatementSha(iso)!==iso.statementSha||
        !c.fragments.some(f=>sameLocator(f,iso.titleFragment))||
        !unique(iso.exclusions.map(e=>e.pointId+"/"+coord(e.fragment))))return "invalid PV isolation";
      for(const e of iso.exclusions){
        const f=c.fragments.find(f=>sameLocator(f,e.fragment));
        if(!f||!unique(e.anchors)||e.anchors.length!==f.anchors.length||e.anchors.some(a=>!f.anchors.includes(a))||
          !unique(e.affected.map(coord))||e.affected.some(a=>c.fragments.some(f=>coord(f)===coord(a)))||
          e.disposition==="outside-selected-clause"&&!e.affected.length||!unique(e.pointAnchors.map(canonicalGuideSha))||
          e.pointAnchors.some(a=>{const src=sources.get(a.sourceId);return !src||!unique(a.pages)||a.pages.some(n=>n>src.printedPages);}))return "invalid PV exclusion locator or point source";
      }
      if((iso.scopeReviewSha===undefined)!==(iso.scopeReviewStatementSha===undefined)||iso.scopeReviewStatementSha!==undefined&&iso.scopeReviewStatementSha!==iso.statementSha)return "PV review statement binding stale";
      if(c.review.status==="reviewed"&&(!iso.scopeReviewSha||iso.scopeReviewStatementSha!==iso.statementSha||[c.review.reviewSha,c.review.devSha,c.review.holdoutSha,iso.statementSha].includes(iso.scopeReviewSha)))return "missing separate PV review";
      if(c.review.status==="reviewed"&&p.cards.some(other=>other.review.status==="reviewed"&&other.links.some(l=>l.kind==="normative"&&l.target===c.id)))return "partial PV normative dependency";
    }
    if(p.format==="legacy-h24"){
      if(c.review.status!=="legacy-h24"||!c.anchors.length||!c.fragments.length)return "invalid legacy card";
    }else{
      if(c.review.status==="legacy-h24")return "legacy review in new pack";
      if(c.review.status==="reviewed"){
        if(!c.anchors.length||!c.fragments.length||!unique([c.review.reviewSha,c.review.devSha,c.review.holdoutSha]))return "missing independent review";
        const requiredTrue=(k:string)=>c.requires.some(r=>r.key===k&&r.values.length===1&&r.values[0]===true)||
          p.globalRequires.some(r=>r.key===k&&r.values.length===1&&r.values[0]===true);
        if(c.module!=="base"&&!requiredTrue("module:"+c.module)||c.faction&&!requiredTrue("faction:"+c.faction))return "unconfirmed card scope";
      }
    }
  }
  return null;
}
// Do not allow special prototype keys, non-JSON values, cycles or pathological
// object graphs to reach a schema parser. The v1 pack remains closed even if
// a parser normalizes an unknown property.
function plainJson(raw:unknown):boolean{
  let nodes=0;
  const seen=new Set<object>();
  function visit(x:unknown,depth:number):boolean{
    if(++nodes>250_000||depth>32)return false;
    if(x===null||typeof x==="string"||typeof x==="boolean"||typeof x==="number"&&Number.isFinite(x))return true;
    if(!x||typeof x!=="object"||seen.has(x))return false;
    if(!Array.isArray(x)&&![null,Object.prototype].includes(Object.getPrototypeOf(x)))return false;
    seen.add(x);
    // Shared references used by the local adapter are acyclic; only active
    // ancestry is rejected, not a repeated identical value at another path.
    const ok=Object.entries(x).every(([k,v])=>!["__proto__","prototype","constructor"].includes(k)&&visit(v,depth+1));
    seen.delete(x);return ok;
  }
  try{return visit(raw,0);}catch{return false;}
}
export const qualificationPackSchema=z.preprocess(raw=>plainJson(raw)?raw:undefined,shape.superRefine((p,ctx)=>{
  const error=checkShape(p);if(error)ctx.addIssue({code:"custom",message:error});
}));

// A runtime authority must carry the exact digest from a trusted registration.
// No user-supplied digest/edition can authorize a different pack.
export type PackAuthority={edition:string;gameBggId:number;guideId:string;guideSha:string;packSha:string;sources:readonly {id:string;sha256:string}[]};
const verifiedPacks=new WeakSet<object>();
declare const authorized: unique symbol;
export type AuthorizedPack=QualificationPack&{readonly [authorized]:true};
function freeze<T>(x:T):T{
  if(x&&typeof x==="object"){Object.values(x).forEach(freeze);Object.freeze(x);}
  return x;
}
export function authorizeQualificationPack(raw:unknown, authority:PackAuthority):AuthorizedPack|null{
  const result=qualificationPackSchema.safeParse(raw);if(!result.success)return null;
  const p=result.data;
  if(p.format!=="qualification-v1"||p.edition!==authority.edition||p.gameBggId!==authority.gameBggId||
    p.guideId!==authority.guideId||p.guideSha!==authority.guideSha||canonicalGuideSha(p)!==authority.packSha||
    p.sources.length!==authority.sources.length||!unique(authority.sources.map(s=>s.id))||
    !p.sources.every(s=>authority.sources.some(a=>a.id===s.id&&a.sha256===s.sha256)))return null;
  const verified=freeze(p);verifiedPacks.add(verified);return verified as AuthorizedPack;
}

// Closed vocabulary *per edition*. Unknown values are only observations,
// never an affirmative authorization. No object/prototype keys are admitted.
export function validQualificationFacts(pack:QualificationPack,facts:unknown):facts is Declared {
  if(!facts||typeof facts!=="object"||Array.isArray(facts)||![null,Object.prototype].includes(Object.getPrototypeOf(facts)))return false;
  return Object.entries(facts).every(([k,v])=>{
    const d=pack.context.find(c=>c.key===k);return !!d&&permits(d,v,true);
  });
}
const incompatible=():Gate=>({state:"incompatible",missing:[]});
function deps(rs:Shape["globalRequires"]){return rs.map(r=>({key:r.key as FactKey,values:r.values as Value[]}));}
export function qualificationGate(pack:AuthorizedPack, cardId:string, facts:unknown):Gate{
  // Legacy keeps its H24 graph and projection, not this new all-fragments gate.
  if(!verifiedPacks.has(pack)||pack.format!=="qualification-v1"||!validQualificationFacts(pack,facts))return incompatible();
  if(pack.factions.some(f=>f.module!=="base"&&facts["faction:"+f.id as FactKey]===true&&facts["module:"+f.module as FactKey]===false))return incompatible();
  const declared=facts;
  const seen=new Set<string>(), missing=new Set<FactKey>();
  let bad=false;
  const domains=new Map<FactKey,readonly Value[]>();
  const inspectRequirements=(rs:Shape["globalRequires"])=>{
    const ds=deps(rs);
    for(const d of ds){
      const prior=domains.get(d.key);
      const intersection=prior?prior.filter(v=>d.values.includes(v)):d.values;
      if(!intersection.length)bad=true;
      domains.set(d.key,intersection);
    }
    const g=matchDependencies(ds,declared);
    if(g.state==="incompatible")bad=true;g.missing.forEach(k=>missing.add(k));
  };
  inspectRequirements(pack.globalRequires);
  function visit(cid:string){
    if(seen.has(cid))return;seen.add(cid);
    const c=pack.cards.find(x=>x.id===cid);
    if(!c||c.review.status!=="reviewed"){bad=true;return;}
    inspectRequirements(c.requires);
    // Navigation is not an implicit authorization, nor a normative blocker.
    c.links.filter(l=>l.kind==="normative").forEach(l=>visit(l.target));
  }
  visit(cardId);
  return bad?incompatible():missing.size?{state:"inconnu",missing:[...missing]}:{state:"compatible",missing:[]};
}
// Static binding before a v1 theme/title/count is even emitted. The same
// check is reused immediately before rendering and never substitutes for
// per-request fact gating or the server's live source/owner checks.
function matchesGuide(pack:AuthorizedPack,guide:RulesGuide):boolean{
  return verifiedPacks.has(pack)&&pack.format==="qualification-v1"&&guide.jeu.id===pack.guideId&&canonicalGuideSha(guide)===pack.guideSha&&
    pack.sources.every(s=>guide.sources.some(g=>g.id===s.id&&g.titre===s.title&&g.pages===s.printedPages));
}
function validPvIsolationStructure(c:Card,f:GuideFiche,guide:RulesGuide,pack:QualificationPack):boolean{
  // A point can be declared in either direction by imported metadata. A
  // mismatch is not absence of uncertainty. Only v1 reviewed projections
  // with exact bidirectional identity can use the isolation contract.
  const reverse=guide.pointsAVerifier.filter(p=>p.fiches.includes(f.id));
  const ids=f.pv;
  if(!unique(ids)||!unique(reverse.map(p=>p.id))||ids.length!==reverse.length||ids.some(id=>!reverse.some(p=>p.id===id)))return false;
  const iso=c.pvIsolation;
  if(!ids.length)return !iso;
  if(!iso||canonicalGuideSha(f)!==iso.parentSha||pvIsolationStatementSha(iso)!==iso.statementSha||iso.exclusions.length!==ids.length*c.fragments.length)return false;
  const first=firstRendered(c);
  if(!first||!sameLocator(first,iso.titleFragment))return false;
  const titleBlock=f[first.level][first.index];
  if(!titleBlock||titleBlock.t!=="p"||canonicalGuideSha(titleBlock)!==first.sha256||splitLead(titleBlock.x)?.term!==iso.projectionTitle)return false;
  for(const id of ids){
    const points=guide.pointsAVerifier.filter(p=>p.id===id);
    if(points.length!==1)return false;
    const p=points[0];
    if(!unique(p.fiches)||!unique(p.sources)||!p.sources.length||p.sources.some(s=>!pack.sources.some(src=>src.id===s)))return false;
    for(const fragment of c.fragments){
      const matches=iso.exclusions.filter(e=>e.pointId===id&&sameLocator(e.fragment,fragment));
      if(matches.length!==1)return false;
      const e=matches[0],block=f[fragment.level][fragment.index];
      if(e.pointSha!==canonicalGuideSha(p)||!block||canonicalGuideSha(block)!==fragment.sha256||!blockTexts(block).some(text=>text.includes(e.boundary))||
        e.anchors.length!==fragment.anchors.length||e.anchors.some(a=>!fragment.anchors.includes(a))||
        e.pointAnchors.some(a=>!p.sources.includes(a.sourceId))||p.sources.some(src=>!e.pointAnchors.some(a=>a.sourceId===src)))return false;
      for(const affected of e.affected){
        const b=f[affected.level][affected.index];
        if(!b||canonicalGuideSha(b)!==affected.sha256||c.fragments.some(fr=>coord(fr)===coord(affected)))return false;
      }
    }
  }
  return true;
}
function validPvIsolation(c:Card,f:GuideFiche,guide:RulesGuide,pack:AuthorizedPack):boolean{
  return (!c.pvIsolation||c.review.status==="reviewed"&&!!c.pvIsolation.scopeReviewSha&&c.pvIsolation.scopeReviewStatementSha===c.pvIsolation.statementSha)&&validPvIsolationStructure(c,f,guide,pack);
}
// Authoring diagnostic only: a PENDING proposal has no review and cannot
// yield a fragment, theme, title or proof through this boolean helper.
export function pvIsolationProposalValid(raw:unknown,cid:string,guide:RulesGuide):boolean{
  const parsed=qualificationPackSchema.safeParse(raw);if(!parsed.success)return false;
  const p=parsed.data,c=p.cards.find(c=>c.id===cid),f=guide.fiches.find(f=>f.id===cid);
  return p.format==="qualification-v1"&&guide.jeu.id===p.guideId&&canonicalGuideSha(guide)===p.guideSha&&
    p.sources.every(s=>guide.sources.some(g=>g.id===s.id&&g.titre===s.title&&g.pages===s.printedPages))&&
    !!c&&c.review.status==="pending"&&!!c.pvIsolation&&!c.pvIsolation.scopeReviewSha&&!c.pvIsolation.scopeReviewStatementSha&&!!f&&!f.spoiler&&f.cat===c.theme&&
    moduleOfFiche(guide,f)?.id===c.module&&validPvIsolationStructure(c,f,guide,p);
}
function validScopeTitle(c:Card,f:GuideFiche,guide:RulesGuide):boolean{
  if(!c.scopeTitle)return true;
  if(c.pvIsolation||f.pv.length||guide.pointsAVerifier.some(p=>p.fiches.includes(f.id)))return false;
  const first=firstRendered(c);
  if(!first||!sameLocator(first,c.scopeTitle.fragment)||!sameLocator(c.fragments[0],c.scopeTitle.fragment))return false;
  const block=f[first.level][first.index];
  return !!block&&block.t==="p"&&canonicalGuideSha(block)===first.sha256&&splitLead(block.x)?.term===c.scopeTitle.title;
}
// Authoring diagnostic only. This boolean cannot promote a PENDING title.
export function scopeTitleProposalValid(raw:unknown,cid:string,guide:RulesGuide):boolean{
  const parsed=qualificationPackSchema.safeParse(raw);if(!parsed.success)return false;
  const p=parsed.data,c=p.cards.find(c=>c.id===cid),f=guide.fiches.find(f=>f.id===cid);
  return p.format==="qualification-v1"&&guide.jeu.id===p.guideId&&canonicalGuideSha(guide)===p.guideSha&&
    p.sources.every(s=>guide.sources.some(g=>g.id===s.id&&g.titre===s.title&&g.pages===s.printedPages))&&
    !!c&&c.review.status==="pending"&&!!c.scopeTitle&&!!f&&!f.spoiler&&f.cat===c.theme&&
    moduleOfFiche(guide,f)?.id===c.module&&validScopeTitle(c,f,guide);
}
function staticFragments(pack:AuthorizedPack,cid:string,guide:RulesGuide){
  const c=pack.cards.find(x=>x.id===cid),f=guide.fiches.find(x=>x.id===cid);
  if(!c||c.review.status!=="reviewed"||!f||f.cat!==c.theme||moduleOfFiche(guide,f)?.id!==c.module||f.spoiler||!validPvIsolation(c,f,guide,pack)||!validScopeTitle(c,f,guide))return null;
  const category=guide.categories.find(x=>x.id===f.cat);
  if(!category||((category.faction?category.id:undefined)!==c.faction)||!f.refs.length||f.refs.some(r=>{
    const source=pack.sources.find(s=>s.id===r.doc);
    return !source||!r.section.trim()||!r.pages?.length||r.pages.some(page=>page<1||page>source.printedPages);
  }))return null;
  const projected=c.fragments.map(x=>({fragment:x,block:f[x.level][x.index]}));
  if(projected.some(({fragment,block})=>!block||canonicalGuideSha(block)!==fragment.sha256))return null;
  // A block-specific scope in the guide must be modeled explicitly by the
  // pack rather than asking a question only after promoting an unseen title.
  for(const x of [f,...projected.map(x=>x.block)]){
    for(const [k,allowed] of [["joueurs",x.joueurs],["mode",x.modes]] as const){
      if(!allowed)continue;
      const rs=[...pack.globalRequires,...c.requires].filter(r=>r.key===k);
      if(!rs.length)return null;
      const values=rs.reduce<readonly Value[]>((values,r)=>values.filter(v=>r.values.includes(v)),rs[0].values);
      if(!values.length||values.some(v=>!(allowed as readonly Value[]).includes(v)))return null;
    }
  }
  for(const {block} of projected)for(const text of blockTexts(block))for(const m of text.matchAll(INLINE_LINK_RE)){
    if(!c.links.some(l=>l.target===m[1]))return null;
    // An explicit label could bypass the projected title, or leak a title
    // when the destination's context is not met. For PV projections, only
    // unlabeled, fact-gated navigation is supported.
    if(pack.cards.some(target=>target.id===m[1]&&(!!target.pvIsolation||!!target.scopeTitle))&&m[2]!==undefined)return null;
  }
  return {f,projected};
}
export const ARCS_BASE_REQUIRES = [
  {key:"joueurs",values:[2,3,4]},
  {key:"mode",values:["standard"]},
  {key:"module:options",values:[false]},
  {key:"module:campagne",values:[false]},
  {key:"module:lars",values:[false]},
  {key:"profil",values:[true]},
] as const;
export function arcsBaseQualificationValid(pack:AuthorizedPack):boolean {
  if(!verifiedPacks.has(pack)||pack.edition!=="arcs-vf-2024-base"||pack.format!=="qualification-v1")return false;
  if(!pack.cards.some(c=>c.review.status==="reviewed")||pack.cards.some(c=>c.module!=="base"||c.faction||c.theme.startsWith("campagne")||c.theme.startsWith("lars")||c.theme==="heros"))return false;
  return ARCS_BASE_REQUIRES.every(required=>pack.globalRequires.some(actual=>actual.key===required.key&&
    actual.values.length===required.values.length&&actual.values.every(v=>(required.values as readonly Value[]).includes(v))));
}
// R49G: separate consultation scopes share one exact guide/source authority.
// No base fragment becomes qualified in a Héros & Savoirs game implicitly.
export const ARCS_HS_COMMON = [
  {key:"joueurs",values:[2,3,4]},
  {key:"mode",values:["standard","heros-savoirs"]},
  {key:"module:campagne",values:[false]},
  {key:"module:lars",values:[false]},
  {key:"profil",values:[true]},
] as const;
const ARCS_STANDARD_CARD_REQUIRES=[{key:"mode",values:["standard"]},{key:"module:options",values:[false]}] as const;
const ARCS_HS_CARD_REQUIRES=[{key:"mode",values:["heros-savoirs"]},{key:"module:options",values:[true]}] as const;
type ExactRequirements=readonly {key:string,values:readonly Value[]}[];
function exactRequirements(actual:QualificationPack["globalRequires"],expected:ExactRequirements):boolean{
  return actual.length===expected.length&&expected.every(r=>actual.some(a=>a.key===r.key&&a.values.length===r.values.length&&a.values.every(v=>r.values.includes(v))));
}
const arcsBaseIds=new Set(["but","mener","declarer","suivre","initiative","installation","materiel-base","plateau","actions-couleurs","economie","mouvement","cour","prelude","combattre","raid","outrage","score-ambitions","fin-chapitre","precisions"]);
export function arcsHsQualificationValid(pack:AuthorizedPack):boolean{
  if(!verifiedPacks.has(pack)||pack.format!=="qualification-v1"||pack.edition!=="arcs-vf-2024-base"||!exactRequirements(pack.globalRequires,ARCS_HS_COMMON))return false;
  if(pack.context.filter(c=>c.key.startsWith("card:")).length!==1||!pack.context.some(c=>c.key==="card:mystique"&&c.kind==="boolean"))return false;
  if(!pack.cards.some(c=>c.module==="options"&&c.review.status==="reviewed"))return false;
  return pack.cards.every(c=>{
    if(c.faction||c.links.some(l=>l.kind==="normative"))return false;
    if(c.module==="base")return arcsBaseIds.has(c.id)&&exactRequirements(c.requires,ARCS_STANDARD_CARD_REQUIRES);
    if(c.module!=="options"||c.theme!=="heros")return false;
    if(c.id==="choisir-heros")return exactRequirements(c.requires,ARCS_HS_CARD_REQUIRES);
    if(c.id==="mystique")return exactRequirements(c.requires,[...ARCS_HS_CARD_REQUIRES,{key:"card:mystique",values:[true]}]);
    return false;
  })&&pack.cards.filter(c=>c.module==="base"&&c.review.status==="reviewed").length===arcsBaseIds.size;
}
export function arcsProfileGate(pack:AuthorizedPack,facts:Declared):Gate{
  if(!arcsHsQualificationValid(pack))return matchDependencies(ARCS_BASE_REQUIRES,facts);
  const common=matchDependencies(ARCS_HS_COMMON,facts);if(common.state!=="compatible")return common;
  return matchDependencies(facts.mode==="standard"?ARCS_STANDARD_CARD_REQUIRES:ARCS_HS_CARD_REQUIRES,facts);
}
export function arcsCardVisibleInMode(pack:AuthorizedPack,id:string,facts:Declared):boolean{
 const c=pack.cards.find(c=>c.id===id&&c.review.status==="reviewed");
 return !!c&&arcsProfileGate(pack,facts).state==="compatible"&&(c.module==="base"?facts.mode==="standard":c.module==="options"&&facts.mode==="heros-savoirs");
}
export function qualificationGuideValid(pack:AuthorizedPack,guide:RulesGuide):boolean{
  return matchesGuide(pack,guide)&&pack.cards.every(c=>c.review.status!=="reviewed"||!!staticFragments(pack,c.id,guide));
}
export function qualifiedFragments(pack:AuthorizedPack,cardId:string,facts:unknown,guide:RulesGuide){
  if(qualificationGate(pack,cardId,facts).state!=="compatible"||!matchesGuide(pack,guide)||!validQualificationFacts(pack,facts))return null;
  const seen=new Set<string>();
  const check=(cid:string):{fragment:Shape["cards"][number]["fragments"][number];block:GuideFiche["essentiel"][number]}[]|null=>{
    const c=pack.cards.find(x=>x.id===cid),bound=staticFragments(pack,cid,guide);
    if(!c||!bound)return null;
    const {f,projected}=bound;
    for(const x of [f,...projected.map(x=>x.block)]){
      if(x.joueurs&&matchDependencies([{key:"joueurs",values:x.joueurs}],facts).state!=="compatible")return null;
      if(x.modes&&matchDependencies([{key:"mode",values:x.modes}],facts).state!=="compatible")return null;
    }
    if(!seen.has(cid)){
      seen.add(cid);
      for(const l of c.links)if(l.kind==="normative"&&!seen.has(l.target)&&!check(l.target))return null;
    }
    return projected;
  };
  return check(cardId);
}
export function qualificationNavigation(pack:AuthorizedPack,cardId:string,facts:unknown,guide:RulesGuide):readonly string[]{
  if(!qualifiedFragments(pack,cardId,facts,guide))return [];
  const c=pack.cards.find(x=>x.id===cardId)!;
  return c.links.filter(l=>l.kind==="navigation"&&!!qualifiedFragments(pack,l.target,facts,guide)).map(l=>l.target);
}

// Compatibility adapter for the already-pinned H24 pilot. Its references
// include ranges rather than atomic clauses; do not pretend these are v1
// semantic reviews. No card outside the old tranche can be granted.
export function legacyProjectionSha(pin:ConsultationPin,guide:RulesGuide):string|null{
  const ids=Object.values(pin.tranche).flat() as readonly string[];
  const cards=ids.map(id=>guide.fiches.find(f=>f.id===id));
  if(cards.some(c=>!c))return null;
  const scoped=cards as GuideFiche[];
  const categories=guide.categories.filter(c=>scoped.some(f=>f.cat===c.id));
  const modules=guide.modules.filter(m=>categories.some(c=>(c.module??"base")===m.id));
  const sources=guide.sources.filter(s=>s.id===pin.sourceId);
  if(categories.length!==Object.keys(pin.tranche).length||scoped.some(f=>!moduleOfFiche(guide,f))||sources.length!==1)return null;
  return canonicalGuideSha({edition:pin.edition,guideId:guide.jeu.id,editionText:guide.jeu.editionConnue,tranche:pin.tranche,cards:scoped,categories,modules,sources});
}
const bool=(key:string)=>({key,kind:"boolean" as const});
const players={key:"joueurs",kind:"integer" as const,min:2,max:6};
export function legacyQualificationPack(pin:ConsultationPin,guide:RulesGuide):AuthorizedPack|null{
  if(guide.jeu.id!==pin.guideId||canonicalGuideSha(guide)!==pin.guideSha)return null;
  const context:Context[]=pin.edition==="root-vf-2023"?[
    players,bool("module:riviere"),bool("faction:marquise"),bool("faction:canopee"),bool("faction:culte"),
    {key:"mode",kind:"enum",values:["standard","alternate"]},{key:"palier",kind:"legacy-slug"}
  ]:pin.edition==="eclipse-vf-base"?[players]:pin.edition==="arcs-vf-2024-base"?[]:[players,bool("profil")];
  const known=new Set(Object.values(pin.tranche).flat() as readonly string[]);
  const anchors:Shape["anchors"]=[],cards:Shape["cards"]=[];
  for(const [theme,ids] of Object.entries(pin.tranche)){
    for(const fid of ids as readonly string[]){
      const f=guide.fiches.find(x=>x.id===fid&&x.cat===theme),category=guide.categories.find(x=>x.id===theme);
      const mod=f&&moduleOfFiche(guide,f);
      if(!f||!category||!mod||f.refs.length===0||f.refs.some(r=>r.doc!==pin.sourceId||!r.pages?.length))return null;
      const refIds=f.refs.map((r,i)=>{
        const id=f.id+"-ref-"+(i+1);
        anchors.push({id,sourceId:r.doc,section:r.section,pages:r.pages!,precision:"legacy-reference"});return id;
      });
      const links:Shape["cards"][number]["links"]=[];
      // Legacy normative links are evaluated by H24 with block projection at
      // request time. Record only known targets here; H24 still refuses any
      // inline link outside the tranche. Navigation links never grant access.
      for(const text of [f.titre,f.accroche??"",...f.essentiel.flatMap(blockTexts),...f.detail.flatMap(blockTexts)]){
        for(const ref of text.matchAll(INLINE_LINK_RE)){
          if(known.has(ref[1])&&!links.some(l=>l.target===ref[1]&&l.kind==="normative"))links.push({target:ref[1],kind:"normative"});
        }
      }
      cards.push({id:f.id,theme:f.cat,module:mod.id,...(category.faction?{faction:category.id}:{}),review:{status:"legacy-h24"},
        anchors:refIds,fragments:(["essentiel","detail"] as const).flatMap(level=>f[level].map((b,index)=>({level,index,sha256:canonicalGuideSha(b),anchors:refIds}))),
        requires:[],links});
    }
  }
  const p=qualificationPackSchema.safeParse({
    format:"legacy-h24",edition:pin.edition,guideId:pin.guideId,gameBggId:pin.bggId,guideSha:pin.guideSha,
    sources:[{id:pin.sourceId,sha256:pin.sourceSha,title:pin.sourceTitle,printedPages:pin.pages,physicalPages:"pdfPages" in pin?pin.pdfPages:pin.pages,offset:"pdfPageOffset" in pin?pin.pdfPageOffset:0}],
    context,globalRequires:[],modules:guide.modules.map(m=>m.id),
    factions:guide.categories.filter(c=>c.faction).map(c=>({id:c.id,module:c.module??"base"})),
    cards,anchors,
  });
  if(!p.success||p.data.cards.length!==known.size)return null;
  const verified=freeze(p.data);verifiedPacks.add(verified);return verified as AuthorizedPack;
}
export function legacyQualifiedCard(pack:AuthorizedPack,f:GuideFiche):boolean{
  if(!verifiedPacks.has(pack)||pack.format!=="legacy-h24")return false;
  const c=pack.cards.find(x=>x.id===f.id&&x.theme===f.cat);
  return !!c&&c.review.status==="legacy-h24"&&c.fragments.length===f.essentiel.length+f.detail.length&&
    c.fragments.every(x=>f[x.level][x.index]&&canonicalGuideSha(f[x.level][x.index])===x.sha256);
}
