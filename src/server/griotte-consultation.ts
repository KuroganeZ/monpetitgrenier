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
import { legacyQualificationPack, legacyQualifiedCard, validQualificationFacts, legacyProjectionSha, qualificationGate, qualificationGuideValid, qualifiedFragments, rootSetupQualificationValid, arcsBaseQualificationValid, arcsHsQualificationValid, arcsProfileGate, arcsCardVisibleInMode, type AuthorizedPack } from "@/lib/griotte/qualification-pack";
import { eclipseV1Allowed, eclipseV1LegacyPin, eclipseV1ProfileGate } from "@/lib/griotte/eclipse-qualification";
import { readApprovedQualification } from "./griotte-qualification";
import { rawQuarantineEnabled } from "./griotte-raw-quarantine";
import { consultationPath, rootSetupPrompt, type ConsultationResponse, type ConsultationPrompt } from "@/lib/griotte/consultation-view";

export const consultationEnabled=()=>process.env.MPG_GRIOTTE_CONSULTATION==="1";
const blocked=():ConsultationResponse=>({status:"blocked"});
type Scope={gameId:string;revision:string;guide:RulesGuide;sourceSha:string;pin:ConsultationPin;key:ConsultationGame;pack:AuthorizedPack;qualification:AuthorizedPack|null;qualificationSha:string|null};

async function operatorManifest(ownerId:string,key:ConsultationGame){
  const pin=CONSULTATION_REGISTRY[key];
  if(!consultationEnabled()||!ownerId||(key==="arcs"&&rawQuarantineEnabled()))return null;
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
    if(!m.gameId||!m.rulebookId||m.ownerId!==ownerId||m.edition!==pin.edition||(!m.qualification&&m.guideSha!==pin.guideSha)||m.sourceSha!==pin.sourceSha)return null;
    return m;
  }catch{return null;}
}
export async function consultationOwnerAllowed(ownerId:string,key:ConsultationGame="root"){
  return (key==="arcs"||key==="eclipse")?!!await scope(ownerId,key):!!await operatorManifest(ownerId,key)&&!!await db.user.findUnique({where:{id:ownerId},select:{id:true}});
}
// Navigation must never infer a verified game from a title or BGG id alone.
export async function consultationOwnerGameId(ownerId:string,key:ConsultationGame):Promise<string|null>{
  try{return (await scope(ownerId,key))?.gameId??null;}catch{return null;}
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
  // Reactivate the old thirteen only with an operator-pinned compatibility
  // proof equal to the canonical projection of the original Root guide.
  // Never repin another edition or trust a pack to claim legacy privileges.
  const baselineRootProjection="dc2eb61ef65e5c6674a518f0d67695973822d11383b372c3c4c791713d535163";
  const oldArcs=key==="arcs"&&m.guideSha==="0dcd8f6561460602919684e0a28398d39332cb4906f37f7cf0f79dbb90fc6f6e";
  const newEclipse=key==="eclipse"&&m.guideSha!==pin.guideSha;
  if(m.guideSha!==pin.guideSha&&!oldArcs&&!newEclipse&&(key!=="root"||m.qualification?.legacyCompatibilitySha!==baselineRootProjection||
    legacyProjectionSha(pin,stored.guide)!==baselineRootProjection))return null;
  const pack=legacyQualificationPack(newEclipse?eclipseV1LegacyPin(pin,m.guideSha):{...pin,guideSha:m.guideSha} as ConsultationPin,stored.guide);
  if(!pack)return null;
  const qualification=m.qualification?await readApprovedQualification(m,pin):null;
  if(m.qualification&&!qualification)return null;
  if(newEclipse&&(m.qualification?.legacyCompatibilitySha||!eclipseV1Allowed(game.id,stored.guide,qualification,process.env.MPG_GRIOTTE_ECLIPSE_V1_AUTHORITY)))return null;
  if(key==="arcs"&&(!qualification||(!arcsBaseQualificationValid(qualification)&&(oldArcs||!arcsHsQualificationValid(qualification)))))return null;
  if(qualification){
    // Shared context fields must have identical domains. A pack may narrow
    // individual cards through requirements, not corrupt legacy observations.
    if(qualification.context.some(c=>pack.context.some(old=>old.key===c.key&&canonicalGuideSha(old)!==canonicalGuideSha(c))))return null;
    // Root overlay must declare the faction setup method if qualified setup
    // cards are present. No ambiguous interpretation of the global mode.
    if(key==="root"&&!rootSetupQualificationValid(qualification,stored.guide))return null;
    // Only the pinned guide supplies actual category titles.
    if(!qualificationGuideValid(qualification,stored.guide))return null;
    // New labels cannot shadow a historical H24 card or its proof.
    if(qualification.cards.some(c=>c.scopeTitle&&pack.cards.some(old=>old.id===c.id)))return null;
  }
  // Detect guide or operator selection changed during source/pack verification.
  const current=await getRulesGuideWithConsultationRevision(game.id);
  const manifestNow=await operatorManifest(ownerId,key);
  if(!current||current.revision!==stored.revision||!manifestNow||canonicalGuideSha(manifestNow)!==canonicalGuideSha(m))return null;
  if(newEclipse&&!eclipseV1Allowed(game.id,current.guide,qualification,process.env.MPG_GRIOTTE_ECLIPSE_V1_AUTHORITY))return null;
  const qualificationSha=m.qualification?.packSha??null;
  return {gameId:game.id,revision:qualificationSha?canonicalGuideSha({revision:stored.revision,qualificationSha,sourceSha:source.sha256}):stored.revision,
    guide:stored.guide,sourceSha:source.sha256,pin,key,pack,qualification,qualificationSha};
}

// New arbitrations share the exact owner/source/guide/operator authority as
// consultation. Separate explicit opt-in means edited code alone grants nothing.
export async function rootAtomicAuthority(ownerId:string,gameId:string):Promise<string|null>{
  const approved=process.env.MPG_GRIOTTE_ROOT_ATOMIC_AUTHORITY;
  if(!approved||!/^([a-f0-9]{64})$/.test(approved))return null;
  const s=await scope(ownerId,"root");
  if(!s||s.gameId!==gameId||!s.qualificationSha)return null;
  const digest=canonicalGuideSha({gameId:s.gameId,sourceSha:s.sourceSha,guideSha:canonicalGuideSha(s.guide),packSha:s.qualificationSha});
  return digest===approved?canonicalGuideSha({digest,revision:s.revision}):null;
}

const isTranche=(s:Scope,id:string)=>s.pack.cards.some(c=>c.id===id&&c.review.status==="legacy-h24");
const v1Card=(s:Scope,id:string)=>s.qualification?.cards.find(c=>c.id===id&&c.review.status==="reviewed");
const filterFacts=(pack:AuthorizedPack,facts:Declared):Declared=>Object.fromEntries(Object.entries(facts).filter(([k])=>pack.context.some(c=>c.key===k)));
function scopeFacts(s:Scope,facts:Declared):boolean{
  if(!s.qualification)return validQualificationFacts(s.pack,facts);
  return Object.keys(facts).every(k=>s.pack.context.some(c=>c.key===k)||s.qualification!.context.some(c=>c.key===k))&&
    validQualificationFacts(s.pack,filterFacts(s.pack,facts))&&validQualificationFacts(s.qualification,filterFacts(s.qualification,facts));
}
const legacySetup=new Set(["marquise-mise-en-place","canopee-mise-en-place","culte-mise-en-place"]);
function setupNotice(s:Scope,f:GuideFiche){
  return s.key==="root"&&s.qualification?.context.some(c=>c.key==="setup-method")&&f.id.endsWith("-mise-en-place")&&s.guide.categories.some(c=>c.id===f.cat&&c.faction)?
    {notice:"Instructions standard de faction ; pour choisir une clairière, vérifie les restrictions du plateau et de la situation."}:{};
}
function v1Gate(s:Scope,f:GuideFiche,facts:Declared):Gate{
  if(!s.qualification)return {state:"incompatible",missing:[]};
  const v=filterFacts(s.qualification,facts);
  const g=qualificationGate(s.qualification,f.id,v);
  return g.state==="compatible"&&!qualifiedFragments(s.qualification,f.id,v,s.guide)?{state:"incompatible",missing:[]}:g;
}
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
  if(s.key==="root"&&s.qualification?.context.some(c=>c.key==="setup-method")&&legacySetup.has(f.id))deps.push({key:"setup-method",values:["standard"]});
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
  if(!legacyQualifiedCard(s.pack,f)||!cat||!mod||!Object.hasOwn(s.pin.tranche,f.cat)||!((s.pin.tranche as Record<string,readonly string[]>)[f.cat]).includes(f.id)||!provenance(s,f)||!hasExactProjection(s,f))return {state:"incompatible",missing:[]};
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
const nav=(s:Scope,f:GuideFiche)=>({id:f.id,title:v1Card(s,f.id)?.pvIsolation?.projectionTitle??v1Card(s,f.id)?.scopeTitle?.title??f.titre,href:`${consultationPath(s.key)}/fiche/${f.id}`});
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
function prompt(s:Scope,k:FactKey):ConsultationPrompt|null{
 if(s.key==="eclipse"&&s.qualification&&s.pack.cards.length===0){
   if(k==="profil")return {key:k,label:"Jouez-vous exclusivement avec les Terriens, sans portails ni modules facultatifs ?",help:"Vérifie les plateaux de tous les joueurs et le matériel retenu. Réponds Non ou Je ne sais pas si une espèce extraterrestre ou un module est utilisé.",input:{kind:"boolean"}};
   if(k==="joueurs")return {key:k,label:"Combien de joueurs humains ?",help:"Compte les humains, pas les vaisseaux non-joueurs.",input:{kind:"integer",min:2,max:6}};
   if(k==="mode")return {key:k,label:"Quel mode utilisez-vous ?",help:"Vérifie qu’il s’agit du jeu de base standard.",input:{kind:"enum",options:[{value:"standard",label:"Jeu de base standard"}]}};
 }
 if(s.key==="arcs"){
   if(k==="profil")return {key:k,label:"As-tu vérifié qu’aucune autre carte ne modifie la règle consultée ?",help:"Vérifie les cartes en jeu. Réponds Non ou Je ne sais pas si une capacité extérieure à la règle consultée la modifie, ou si tu n’as pas vérifié.",input:{kind:"boolean"}};
   if(k==="card:mystique")return {key:k,label:"As-tu vérifié la carte Mystique VF de la boîte de base ?",help:"Compare-la à la carte Mystique du livret français d’août 2024 (page 21). Les autres éditions et cartes ne sont pas couvertes ici.",input:{kind:"boolean"}};
   if(k==="joueurs")return {key:k,label:"Combien de joueurs humains ?",help:"Le guide qualifié couvre les parties de base à 2, 3 ou 4 joueurs.",input:{kind:"integer",min:2,max:4}};
   if(k==="mode")return {key:k,label:"Quel mode de jeu ?",help:"Confirme le mode effectivement choisi.",input:{kind:"enum",options:[{value:"standard",label:"Session unique sans Héros & Savoirs"},{value:"heros-savoirs",label:"Session unique avec Héros & Savoirs"},{value:"campagne",label:"Campagne Les Confins Dévastés"},{value:"lars",label:"Variante LARS"}]}};
 }
 const d=fields[k];
 const def=s.qualification?.context.find(c=>c.key===k);
 if(d&&(!def||k!=="mode"&&k!=="palier"))return {key:k,...d};
 if(!def)return null;
 const setupPrompt=def.kind==="enum"?rootSetupPrompt(s.key,k,def.values):null;
 if(setupPrompt)return setupPrompt;
 if(k==="setup-method"&&def.kind==="enum")return {key:k,label:"Quelle méthode d’installation de faction utilisez-vous ?",help:"Vérifie si vous suivez les instructions du plateau ou une carte de mise en place avancée. C’est distinct du mode général choisi.",input:{kind:"enum",options:def.values.map(value=>({value,label:value==="standard"?"Instructions standard":"Carte de mise en place"}))}};
 const selectedModule=k.startsWith("module:")?s.guide.modules.find(m=>m.id===k.slice(7)):null;
 const faction=k.startsWith("faction:")?s.guide.categories.find(c=>c.id===k.slice(8)&&c.faction):null;
 if(def.kind==="boolean")return {key:k,label:selectedModule?selectedModule.titre+" est-il utilisé ?":faction?faction.titre+" participe à cette partie ?":"Ce contexte est-il confirmé ?",help:"Vérifie les éléments réellement sélectionnés pour cette partie.",input:{kind:"boolean"}};
 if(def.kind==="integer")return {key:k,label:"Quelle valeur est observée ?",help:"Saisis uniquement la valeur réellement vérifiée.",input:{kind:"integer",min:def.min,max:def.max}};
 if(def.kind==="enum")return {key:k,label:k==="mode"?"Quel mode de jeu ?":"Quel contexte est utilisé ?",help:"Confirme le choix indiqué au début de la partie.",input:{kind:"enum",options:def.values.map(value=>({value,label:value}))}};
 return null;
}
export async function consultation(ownerId:string,request:ConsultationRequest):Promise<ConsultationResponse>{
 try{
  const key:ConsultationGame|undefined=request.op==="descriptor"?request.game??"root":
    (Object.keys(CONSULTATION_REGISTRY) as ConsultationGame[]).find(k=>CONSULTATION_REGISTRY[k].edition===request.descriptor.edition);
  if(!key)return blocked();
  const s=await scope(ownerId,key);
  if(!s)return blocked();
  const pin=s.pin;
  const tranche:Record<string,string[]>=Object.create(null);
  for(const c of s.pack.cards)if(c.review.status==="legacy-h24")(tranche[c.theme]??=[]).push(c.id);
  for(const c of s.qualification?.cards??[]){
    if(c.review.status!=="reviewed"||isTranche(s,c.id))continue;
    (tranche[c.theme]??=[]).push(c.id);
  }
  if(request.op==="descriptor")return {status:"descriptor",descriptor:{gameId:s.gameId,version:s.revision,edition:pin.edition,...(s.qualificationSha?{packSha:s.qualificationSha}:{})},editionText:pin.editionText,guideHref:`/library/${s.gameId}/guide`,...(s.qualification?{counts:{qualified:new Set(Object.values(tranche).flat()).size,total:s.key==="arcs"&&s.qualification&&arcsHsQualificationValid(s.qualification)?21:s.key==="arcs"?pin.total:s.guide.fiches.length}}:{})};
  if(request.descriptor.gameId!==s.gameId||request.descriptor.edition!==pin.edition||request.descriptor.version!==s.revision||(request.descriptor.packSha??null)!==s.qualificationSha)return {status:"changed"};
  const facts=request.facts;
  if(!scopeFacts(s,facts))return blocked();
  if(s.key==="root"&&s.qualification&&facts.mode==="standard"&&facts["setup-method"]==="cards")
    return {status:"withheld",state:"incompatible",prompt:null,reason:"Une mise en place globale standard ne peut pas utiliser une carte de mise en place avancée. Corrige le mode ou la méthode d’installation de faction."};
  if(key==="arcs"){
    const profileGate=s.qualification?arcsProfileGate(s.qualification,facts):{state:"incompatible" as const,missing:[]};
    if(profileGate.state!=="compatible")return {status:"withheld",state:profileGate.state,prompt:profileGate.state==="inconnu"?prompt(s,profileGate.missing[0]):null};
  }
  if(key==="eclipse"&&s.qualification&&s.pack.cards.length===0){
    const profile=eclipseV1ProfileGate(s.qualification,facts);
    if(profile.state!=="compatible")return {status:"withheld",state:profile.state,prompt:profile.state==="inconnu"?prompt(s,profile.missing[0]):null};
    for(const theme of Object.keys(tranche)){tranche[theme]=tranche[theme].filter(id=>{const f=s.guide.fiches.find(x=>x.id===id);return !!f&&v1Gate(s,f,facts).state==="compatible";});if(!tranche[theme].length)delete tranche[theme];}
  }
  if(key==="eternal"){
    // The profile is mandatory before any theme/title/article/validate output.
    const ds:Dependency[]=[{key:"profil",values:[true]}];
    if(typeof facts.joueurs==="number")ds.push({key:"joueurs",values:[2,3,4]});
    const profileGate=matchDependencies(ds,facts);
    if(profileGate.state!=="compatible")return {status:"withheld",state:profileGate.state,prompt:profileGate.state==="inconnu"?prompt(s,profileGate.missing[0]):null};
  }
  if(key==="arcs"&&s.qualification){for(const theme of Object.keys(tranche)){tranche[theme]=tranche[theme].filter(id=>arcsCardVisibleInMode(s.qualification!,id,facts));if(!tranche[theme].length)delete tranche[theme];}}
  if(request.op==="home")return {status:"home",themes:Object.keys(tranche).map(k=>({id:k,title:s.guide.categories.find(c=>c.id===k)!.titre,group:s.guide.categories.find(c=>c.id===k)?.faction?"faction":"general"}))};
  if(request.op==="theme"){
    if(!Object.hasOwn(tranche,request.id))return blocked();
    const fs=(tranche[request.id]).map(k=>s.guide.fiches.find(x=>x.id===k)).filter((f):f is GuideFiche=>!!f);
    const states=fs.map(f=>({f,g:isTranche(s,f.id)?gate(s,f,facts):v1Gate(s,f,facts)}));
    const items=states.filter(x=>x.g.state==="compatible").map(x=>nav(s,x.f));
    const missing=states.find(x=>x.g.state==="inconnu")?.g.missing[0];
    return {status:"theme",items,state:items.length?"compatible":missing?"inconnu":"incompatible",prompt:missing?prompt(s,missing):null};
  }
  if(!isTranche(s,request.id)&&!v1Card(s,request.id))return blocked();
  if(key==="arcs"&&s.qualification&&!arcsCardVisibleInMode(s.qualification,request.id,facts))return blocked();
  const f=s.guide.fiches.find(x=>x.id===request.id);if(!f)return blocked();
  if(!isTranche(s,request.id)){
    const p=s.qualification;if(!p)return blocked();
    const g=v1Gate(s,f,facts);
    if(g.state!=="compatible")return {status:"withheld",state:g.state,prompt:g.state==="inconnu"?prompt(s,g.missing[0]):null};
    const observed=filterFacts(p,facts),fragments=qualifiedFragments(p,f.id,observed,s.guide);
    if(!fragments)return blocked();
    if(request.op==="validate")return {status:"valid"};
    const card=v1Card(s,f.id)!;
    const titles=Object.fromEntries(card.links.flatMap(l=>{
      const target=s.guide.fiches.find(x=>x.id===l.target);
      return target&&qualifiedFragments(p,target.id,observed,s.guide)?[[target.id,nav(s,target).title]]:[];
    }));
    const anchorIds=new Set(fragments.flatMap(x=>x.fragment.anchors));
    const proof=p.anchors.filter(a=>anchorIds.has(a.id)).map(a=>{
      const source=p.sources.find(doc=>doc.id===a.sourceId)!;
      return {edition:pin.editionText,revision:s.revision,doc:source.title,section:a.section+(a.subclause?" · "+a.subclause:""),pages:a.pages,sha256:source.sha256,packSha:s.qualificationSha!,anchorId:a.id,...(source.offset?{printedMapping:{pdfPages:a.pages.map(n=>n+source.offset),physicalTotal:source.physicalPages}}:{})};
    });
    if(!proof.length)return blocked();
    return {status:"article",...nav(s,f),themeId:f.cat,qualification:"v1",...(card.pvIsolation?{notice:"Lecture partielle : les points à vérifier du guide restent hors périmètre.",projectionReview:{statementSha:card.pvIsolation.statementSha,scopeReviewSha:card.pvIsolation.scopeReviewSha!}}:setupNotice(s,f)),body:{
      essentiel:fragments.filter(x=>x.fragment.level==="essentiel").sort((a,b)=>a.fragment.index-b.fragment.index).map(x=>x.block),
      detail:fragments.filter(x=>x.fragment.level==="detail").sort((a,b)=>a.fragment.index-b.fragment.index).map(x=>x.block),
    },titles,proof};
  }
  const g=gate(s,f,facts);
  if(g.state!=="compatible")return {status:"withheld",state:g.state,prompt:g.state==="inconnu"?prompt(s,g.missing[0]):null};
  const projected=project(s,f,facts);if(!projected)return blocked();
  if(request.op==="validate")return {status:"valid"};
  const referenced=new Set([...projected.essentiel,...projected.detail].flatMap(blockTexts).flatMap(text=>[...text.matchAll(INLINE_LINK_RE)].map(m=>m[1])));
  const titles=Object.fromEntries(s.guide.fiches.filter(x=>referenced.has(x.id)&&gate(s,x,facts).state==="compatible").map(x=>[x.id,x.titre]));
  return {status:"article",...nav(s,f),themeId:f.cat,...setupNotice(s,f),body:{essentiel:projected.essentiel,detail:projected.detail},titles,
   proof:f.refs.map(r=>({edition:pin.editionText,revision:s.revision,doc:pin.sourceTitle,section:r.section,pages:r.pages!,sha256:s.sourceSha,...("pdfPageOffset" in pin?{printedMapping:{pdfPages:r.pages!.map(p=>p+pin.pdfPageOffset),physicalTotal:pin.pdfPages}}:{})}))};
 }catch{return blocked();}
}
