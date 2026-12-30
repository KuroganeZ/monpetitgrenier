import "server-only";
import { readFile } from "node:fs/promises";
import { db } from "@/lib/db";
import { CONSULTATION_REGISTRY, canonicalGuideSha, type ConsultationGame, type ConsultationPin } from "@/lib/griotte/consultation-pin";
import { consultationOperatorSchema, selectConsultationManifestEntry, type ConsultationRequest } from "@/lib/validation/griotte-consultation";
import { getRulesGuideWithConsultationRevision } from "@/server/rules-guide";
import { getGameById } from "@/server/games";
import { verifyRulebookForConsultation } from "@/server/rulebooks";
import { moduleOfFiche } from "@/lib/rules-guide/navigation";
import { blockTexts, INLINE_LINK_RE } from "@/lib/validation/rules-guide-values";
import type { GuideBlock, GuideFiche, RulesGuide } from "@/lib/validation/rules-guide";
import { matchDependencies, type Dependency, type Gate, type FactKey, type Declared } from "@/lib/griotte/consultation-policy";
import { consultationPath, type ConsultationResponse, type ConsultationPrompt } from "@/lib/griotte/consultation-view";

export const consultationEnabled=()=>process.env.MPG_GRIOTTE_CONSULTATION==="1";
const blocked=():ConsultationResponse=>({status:"blocked"});
type Scope={gameId:string;revision:string;guide:RulesGuide;sourceSha:string;pin:ConsultationPin;key:ConsultationGame};

async function operatorManifest(ownerId:string,key:ConsultationGame){
  const pin=CONSULTATION_REGISTRY[key];
  if(!consultationEnabled()||!ownerId)return null;
  try{
    const manifestPath=process.env.MPG_GRIOTTE_CONSULTATION_MANIFEST;
    if(!manifestPath)return null;
    const bytes=await readFile(/* turbopackIgnore: true */ manifestPath);
    if(bytes.length>4096)return null;
    const manifest=consultationOperatorSchema.safeParse(JSON.parse(bytes.toString("utf8")));
    if(!manifest.success)return null;
    const doc=manifest.data;
    if(doc.ownerId!==ownerId)return null;
    const m=selectConsultationManifestEntry(doc,pin.edition);
    if(!m)return null;
    if(!m.gameId||!m.rulebookId||m.ownerId!==ownerId||m.edition!==pin.edition||m.guideSha!==pin.guideSha||m.sourceSha!==pin.sourceSha)return null;
    return m;
  }catch{return null;}
}
export async function consultationOwnerAllowed(ownerId:string,key:ConsultationGame="root"){
  return !!await operatorManifest(ownerId,key)&&!!await db.user.findUnique({where:{id:ownerId},select:{id:true}});
}
async function scope(ownerId:string,key:ConsultationGame):Promise<Scope|null>{
  const pin=CONSULTATION_REGISTRY[key];
  const m=await operatorManifest(ownerId,key);
  if(!m||!await db.user.findUnique({where:{id:ownerId},select:{id:true}})) return null;
  const game=await getGameById(m.gameId);
  if(!game||game.bggId!==pin.bggId||game.parentGameId!==null||game.partedAt!==null)return null;
  const stored=await getRulesGuideWithConsultationRevision(game.id);
  if(!stored||stored.guide.jeu.id!==pin.guideId||stored.guide.jeu.editionConnue!==pin.editionText||stored.guide.formatVersion!=="3"||canonicalGuideSha(stored.guide)!==m.guideSha)return null;
  const source=await verifyRulebookForConsultation(game.id,m.rulebookId,m.sourceSha,pin.sourceBytes);
  if(!source)return null;
  // Detect a revision changed while the PDF was being verified.
  const current=await getRulesGuideWithConsultationRevision(game.id);
  if(!current||current.revision!==stored.revision)return null;
  return {gameId:game.id,revision:stored.revision,guide:stored.guide,sourceSha:source.sha256,pin,key};
}

const isTranche=(s:Scope,id:string)=>Object.values(s.pin.tranche).some(ids=>(ids as readonly string[]).includes(id));
// This is an editorially closed exception for the two pinned Joyaux blocks, never a generic
// "ignore incompatible blocks" policy. A change to guide bytes or these two markers fails closed.
function joyauxProjectedBlock(s:Scope,f:GuideFiche,b:GuideBlock):boolean{
  return s.key==="eternal"&&f.id==="joyaux"&&((f.essentiel[1]===b&&b.t==="ex")||(f.detail[1]===b&&b.t==="table"))&&b.joueurs?.length===2&&b.joueurs[0]===2&&b.joueurs[1]===4;
}
function hasExactProjection(s:Scope,f:GuideFiche):boolean{
  if(s.key!=="eternal"||f.id!=="joyaux")return true;
  return f.essentiel.filter(b=>b.t==="ex"&&joyauxProjectedBlock(s,f,b)).length===1
   &&f.detail.filter(b=>b.t==="table"&&joyauxProjectedBlock(s,f,b)).length===1
   &&[...f.essentiel,...f.detail].filter(b=>joyauxProjectedBlock(s,f,b)).length===2;
}
function project(s:Scope,f:GuideFiche,facts:Declared):GuideFiche|null{
 if(!hasExactProjection(s,f))return null;
 if(s.key!=="eternal"||f.id!=="joyaux")return f;
 if(typeof facts.joueurs!=="number"||![2,3,4].includes(facts.joueurs))return null;
 if(facts.joueurs!==3)return f;
 return {...f,essentiel:f.essentiel.filter(b=>!joyauxProjectedBlock(s,f,b)),detail:f.detail.filter(b=>!joyauxProjectedBlock(s,f,b))};
}
function dependencies(s:Scope,f:GuideFiche):Dependency[]{
  const cat=s.guide.categories.find(c=>c.id===f.cat),mod=moduleOfFiche(s.guide,f);
  const deps:Dependency[]=[];
  if(mod&&mod.id!=="base")deps.push({key:`module:${mod.id}`,values:[true]});
  if(cat?.faction)deps.push({key:`faction:${cat.id}`,values:[true]});
  if(s.key==="eternal"&&f.id==="joyaux")deps.push({key:"joueurs",values:[2,3,4]});
  for(const x of [f,...f.essentiel.filter(b=>!joyauxProjectedBlock(s,f,b)),...f.detail.filter(b=>!joyauxProjectedBlock(s,f,b))]){
    if(x.joueurs)deps.push({key:"joueurs",values:x.joueurs});
    if(x.modes)deps.push({key:"mode",values:x.modes});
  }
  return deps;
}
function provenance(s:Scope,f:GuideFiche){
  const pin=s.pin;
  const doc=s.guide.sources.find(x=>x.id===pin.sourceId);
  return !!doc&&doc.titre===pin.sourceTitle&&doc.pages===pin.pages&&!f.spoiler&&f.pv.length===0&&f.refs.length>0&&f.refs.every(r=>r.doc===doc.id&&r.section.trim().length>0&&r.pages?.length&&r.pages.every(p=>Number.isInteger(p)&&p>=1&&p<=pin.pages&&(!("pdfPageOffset" in pin)||p+pin.pdfPageOffset<=pin.pdfPages)));
}
function baseGate(s:Scope,f:GuideFiche,facts:Declared):Gate{
  const cat=s.guide.categories.find(c=>c.id===f.cat),mod=moduleOfFiche(s.guide,f);
  if(!cat||!mod||!Object.hasOwn(s.pin.tranche,f.cat)||!((s.pin.tranche as Record<string,readonly string[]>)[f.cat]).includes(f.id)||!provenance(s,f)||!hasExactProjection(s,f))return {state:"incompatible",missing:[]};
  return matchDependencies(dependencies(s,f),facts);
}
function gate(s:Scope,f:GuideFiche,facts:Declared,seen=new Set<string>()):Gate{
  const initial=baseGate(s,f,facts);
  if(initial.state!=="compatible")return initial;
  const projected=project(s,f,facts);if(!projected)return {state:"incompatible",missing:[]};
  if(seen.has(f.id))return initial;
  seen.add(f.id);
  for(const text of [f.titre,f.accroche??"",...projected.essentiel.flatMap(blockTexts),...projected.detail.flatMap(blockTexts)]){
    for(const ref of text.matchAll(INLINE_LINK_RE)){
      const target=s.guide.fiches.find(x=>x.id===ref[1]);
      if(!target)return {state:"incompatible",missing:[]};
      const g=gate(s,target,facts,seen);if(g.state!=="compatible")return g;
    }
  }
  return initial;
}
const nav=(s:Scope,f:GuideFiche)=>({id:f.id,title:f.titre,href:`${consultationPath(s.key)}/fiche/${f.id}`});
const fields:Record<string,{label:string;help:string}>={
 "module:riviere":{label:"L’extension Compagnie de la Rivière est-elle utilisée ?",help:"Vérifie si les éléments de cette extension sont sortis pour cette partie."},
 "faction:marquise":{label:"La Marquise de Chat participe-t-elle ?",help:"Vérifie si son plateau de faction est installé à la table."},
 "faction:canopee":{label:"Les Dynasties de la Canopée participent-elles ?",help:"Vérifie si leur plateau de faction est installé à la table."},
 "faction:culte":{label:"Le Culte des Lézards participe-t-il ?",help:"Vérifie si son plateau de faction est installé à la table."},
 profil:{label:"Jouez-vous au Palier A Débutant, en coopération à 2–4 ?",help:"Vérifie le Palier et la difficulté choisis lors de la mise en place, ainsi que le nombre de joueurs. Réponds Non pour l’entraînement, le solo, ou une autre difficulté ou un autre Palier."},
 joueurs:{label:"Combien de joueurs à la table ?",help:"Compte les joueurs humains de cette partie."},
 mode:{label:"Quel mode de jeu ?",help:"Vérifie le mode du livret utilisé."},
 palier:{label:"Quel palier ?",help:"Vérifie le scénario annoncé avant la partie."}
};
function prompt(k:FactKey):ConsultationPrompt|null{const d=fields[k];return d?{key:k,...d}:null;}
export async function consultation(ownerId:string,request:ConsultationRequest):Promise<ConsultationResponse>{
 try{
  const key:ConsultationGame=request.op==="descriptor"?request.game??"root":request.descriptor.edition==="root-vf-2023"?"root":request.descriptor.edition==="eclipse-vf-base"?"eclipse":"eternal";
  const s=await scope(ownerId,key);
  if(!s)return blocked();
  const pin=s.pin;
  const tranche=pin.tranche as Record<string,readonly string[]>;
  if(request.op==="descriptor")return {status:"descriptor",descriptor:{gameId:s.gameId,version:s.revision,edition:pin.edition},editionText:pin.editionText,guideHref:`/library/${s.gameId}/guide`};
  if(request.descriptor.gameId!==s.gameId||request.descriptor.edition!==pin.edition||request.descriptor.version!==s.revision)return {status:"changed"};
  const facts=request.facts;
  if(key==="root"&&Object.hasOwn(facts,"profil")||key==="eclipse"&&Object.keys(facts).some(k=>k!=="joueurs")||key==="eternal"&&Object.keys(facts).some(k=>k!=="joueurs"&&k!=="profil"))return blocked();
  if(key==="eternal"){
    // The profile is mandatory before any theme/title/article/validate output.
    const ds:Dependency[]=[{key:"profil",values:[true]}];
    if(typeof facts.joueurs==="number")ds.push({key:"joueurs",values:[2,3,4]});
    const profileGate=matchDependencies(ds,facts);
    if(profileGate.state!=="compatible")return {status:"withheld",state:profileGate.state,prompt:profileGate.state==="inconnu"?prompt(profileGate.missing[0]):null};
  }
  if(request.op==="home")return {status:"home",themes:Object.keys(tranche).map(k=>({id:k,title:s.guide.categories.find(c=>c.id===k)!.titre,group:k in pin.factions?"faction":"general"}))};
  if(request.op==="theme"){
    if(!Object.hasOwn(tranche,request.id))return blocked();
    const fs=(tranche[request.id]).map(k=>s.guide.fiches.find(x=>x.id===k)).filter((f):f is GuideFiche=>!!f);
    const states=fs.map(f=>({f,g:gate(s,f,facts)}));
    const items=states.filter(x=>x.g.state==="compatible").map(x=>nav(s,x.f));
    const missing=states.find(x=>x.g.state==="inconnu")?.g.missing[0];
    return {status:"theme",items,state:items.length?"compatible":missing?"inconnu":"incompatible",prompt:missing?prompt(missing):null};
  }
  if(!isTranche(s,request.id))return blocked();
  const f=s.guide.fiches.find(x=>x.id===request.id);if(!f)return blocked();
  const g=gate(s,f,facts);
  if(g.state!=="compatible")return {status:"withheld",state:g.state,prompt:g.state==="inconnu"?prompt(g.missing[0]):null};
  const projected=project(s,f,facts);if(!projected)return blocked();
  if(request.op==="validate")return {status:"valid"};
  const referenced=new Set([...projected.essentiel,...projected.detail].flatMap(blockTexts).flatMap(text=>[...text.matchAll(INLINE_LINK_RE)].map(m=>m[1])));
  const titles=Object.fromEntries(s.guide.fiches.filter(x=>referenced.has(x.id)&&gate(s,x,facts).state==="compatible").map(x=>[x.id,x.titre]));
  return {status:"article",...nav(s,f),themeId:f.cat,body:{essentiel:projected.essentiel,detail:projected.detail},titles,
   proof:f.refs.map(r=>({edition:pin.editionText,revision:s.revision,doc:pin.sourceTitle,section:r.section,pages:r.pages!,sha256:s.sourceSha,...("pdfPageOffset" in pin?{printedMapping:{pdfPages:r.pages!.map(p=>p+pin.pdfPageOffset),physicalTotal:pin.pdfPages}}:{})}))};
 }catch{return blocked();}
}
