import { validAnswer, yesNo, type Fact, type Question, type Result, type Rule } from "./arbiter-contract";
import { evaluateRootAtomic, ROOT_ATOMIC_SOURCE, type AtomicDecision } from "./root-atomic";

export const ROOT_ATOMIC_VERSIONS=["root-outcast-r46","root-acolytes-r46","root-price-r46"] as const;
export type RootAtomicVersion=typeof ROOT_ATOMIC_VERSIONS[number];
export const isRootAtomic=(version:string):version is RootAtomicVersion=>(ROOT_ATOMIC_VERSIONS as readonly string[]).includes(version);
type Walk={q:Question}|{result:Result};
const options=(title:string,help:string,choices:readonly (readonly [string,string])[]):Question=>({title,help,input:{type:"choices",choices:choices.map(([value,label])=>({value,label}))}});
const check=(title:string,help:string):Question=>({title,help,input:yesNo});
const number=(title:string,help:string,max=1000):Question=>({title,help,input:{type:"integer",min:0,max,label:title}});
const colors=[["fox","Renard"],["rabbit","Lapin"],["mouse","Souris"]] as const;
const zones=[["hand","En main"],["revealed","Révélée devant le joueur"],["lostSouls","Âmes perdues"],["discard","Défausse"],["other","Autre zone"]] as const;
function render(d:AtomicDecision):Result {
  // Partial observations can be useful but cannot receive a categorical proof.
  // Keep the verified references visible with a clearly labelled limitation.
  if(["partial_effect_not_qualified","idempotent_already_resolved","needs_fact","invalid","conflict","not_ready","unsupported_variant"].includes(d.code))
    return {status:"clarify",message:d.message+(d.sections?` (${d.sections}, p. ${d.pages})`:"")};
  return {status:"verdict",code:d.code,message:d.message,calculation:d.calculation,source:{edition:"La Loi de Root VF, 3 août 2023",pages:d.pages,sections:d.sections,sha256:ROOT_ATOMIC_SOURCE}};
}
class Ask {constructor(readonly q:Question){}}
class Invalid {}
function walk(version:RootAtomicVersion,facts:readonly Fact[]):Walk{
  let i=0;
  const read=(q:Question):Fact=>{if(i===facts.length)throw new Ask(q);const a=facts[i++];if(!validAnswer(q,a))throw new Invalid();return a;};
  const b=(title:string,help:string)=>{const a=read(check(title,help));return a==="unknown"?null:a==="yes";};
  const c=(title:string,help:string,choices:readonly (readonly [string,string])[])=>{const a=read(options(title,help,choices));return a==="unknown"?null:a;};
  const n=(title:string,help:string,max=1000)=>{const a=read(number(title,help,max));return typeof a==="number"?a:null;};
  const finish=(raw:unknown):Walk=>{if(i!==facts.length)throw new Invalid();return {result:render(evaluateRootAtomic(raw))};};
  const stop=(message:string):Walk=>{if(i!==facts.length)throw new Invalid();return {result:{status:"clarify",message}};};
  try{
    const externalEffect=b("Effet particulier ?","Une carte ou une règle de variante change-t-elle cette situation ? En cas de doute, n’affirme pas que non.");
    if(externalEffect!==false)return stop("Un effet extérieur doit être vérifié avant de trancher.");
    const base={confirmed:true,externalEffect};
    if(version==="root-outcast-r46"){
      const intent=c("Que veux-tu vérifier ?","Choisis le moment concerné.",[["outcast","Définir les Parias"],["route","Destination d’une carte"]]);
      if(!intent)return stop("Choisis une situation précise.");
      const cultPresent=b("Culte en jeu ?","Vérifie que le Culte des Lézards participe.");
      if(intent==="route"){
        const step=c("Quand ?","Distingue la dépense/défausse et le vidage après détermination.",[["spent","Carte dépensée ou défaussée"],["clear","Vidage des Âmes perdues après définition"]]);
        const card=c("Carte concernée","Regarde s’il s’agit d’une Domination.",[["ordinary","Autre carte"],["domination","Domination"]]);
        const observed=b("Étape confirmée ?","Vérifie le moment réellement observé ; le vidage suit la définition des Parias.");
        return finish({...base,intent,cultPresent,step,card,observed});
      }
      const stub={...base,intent,cultPresent,ownTurn:null,step:null,pile:null,complete:null,previous:null,fox:null,rabbit:null,mouse:null};
      if(cultPresent!==true)return finish(stub);
      const ownTurn=b("Aurore du Culte ?","Est-ce le début du tour du Culte, au moment de définir les Parias ?");
      if(ownTurn!==true)return finish({...stub,ownTurn});
      const pile=c("Quelle pile ?","La pile des Âmes perdues se trouve séparément de la défausse habituelle.",[["lostSouls","Âmes perdues"],["commonDiscard","Défausse habituelle"]]);
      if(pile!=="lostSouls")return finish({...stub,ownTurn,step:true,pile});
      const previous=c("Couleur précédente","Regarde le marqueur Parias avant cette étape.",colors);
      const complete=b("Comptage complet ?","Distingue toutes les cartes Renard, Lapin et Souris ; ignore les Oiseaux.");
      const fox=n("Renards","Nombre exact, zéro uniquement si aucune.",1000),rabbit=n("Lapins","Nombre exact de cartes Lapin.",1000),mouse=n("Souris","Nombre exact de cartes Souris.",1000);
      return finish({...stub,ownTurn,step:true,pile,previous,complete,fox,rabbit,mouse});
    }
    if(version==="root-acolytes-r46"){
      const intent=c("Quelle situation ?","Vengeance = guerrier retiré ; Sacrifice = rituel ; reprise = Crépuscule.",[["vengeance","Vengeance"],["sacrifice","Sacrifice"],["retake","Reprendre une carte révélée"]]);
      if(!intent)return stop("Choisis une situation précise.");
      const cultPresent=b("Culte en jeu ?","Vérifie le plateau du Culte des Lézards.");
      if(cultPresent!==true)return stop(cultPresent===false?"Le Culte n’est pas en jeu.":"Confirme la faction.");
      if(intent==="vengeance"){
        const observed=b("Guerrier retiré ?","Une perte annoncée ne suffit pas : identifie une pièce réellement retirée.");
        const unresolved=b("Retrait non traité ?","Ne compte pas une seconde fois un guerrier déjà placé.");
        const battle=b("Pendant un combat ?","Un retrait hors combat ne relève pas de Vengeance.");
        const role=battle===true?c("Rôle du Culte","Le Culte attaquait-il ou défendait-il ?",[["attacker","Attaquant"],["defender","Défenseur"]]):null;
        const owner=c("Propriétaire de la pièce","Un mercenaire de la Compagnie n’est pas une pièce du Culte.",[["cult","Culte"],["other","Autre faction"]]);
        const kind=c("Type de pièce","Identifie précisément ce qui a été retiré.",[["warrior","Guerrier"],["other","Bâtiment ou autre"]]);
        if(observed!==true||unresolved!==true||battle!==true||role!=="defender"||owner!=="cult"||kind!=="warrior")
          return finish({...base,intent,cultPresent,observed,unresolved,battle,role,owner,kind,piece:"observed-piece"});
        const batchComplete=b("Lot complet confirmé ?","Compte chaque guerrier du Culte retiré une seule fois dans ce même événement ; exclus les mercenaires et les autres pièces.");
        const quantity=n("Guerriers du Culte retirés","Nombre exact de guerriers du Culte retirés en défendant dans ce lot, sans doublon.",25);
        return finish({...base,intent,cultPresent,observed,unresolved,battle,role,owner,kind,piece:"observed-batch",batchComplete,quantity});
      }
      const ownTurn=b("Tour du Culte ?","Assure-toi que le Culte est le joueur actif.");
      const phase=b(intent==="retake"?"Reprise au Crépuscule ?":"Jour du Culte ?",intent==="retake"?"Vérifie l’étape de reprise des cartes révélées.":"Le Sacrifice se fait au Jour.");
      const zone=c("Où est la carte ?","Observe uniquement la carte concernée, ne révèle pas ta main.",zones);
      if(intent==="retake"){
        const revealedThisTurn=b("Révélée ce tour ?","Une carte dépensée n’est plus dans l’aire de cartes révélées.");
        return finish({...base,intent,cultPresent,ownTurn,step:phase,card:"observed-card",zone,revealedThisTurn});
      }
      const suit=c("Couleur de la carte","Oiseau seulement pour Sacrifice.",[...colors,["bird","Oiseau"]]);
      const firstUse=b("Première utilisation ce Jour ?","Vérifie que cette même carte n’a pas déjà été révélée ou dépensée ce Jour.");
      const reserve=n("Guerriers en réserve","Compte uniquement les guerriers disponibles dans la réserve du Culte.",25);
      return finish({...base,intent,cultPresent,ownTurn,daylight:phase,card:"observed-card",suit,zone,firstUse,reserve});
    }
    const duchyPresent=b("Duché en jeu ?","Vérifie la faction concernée.");
    const unresolved=b("Retrait non traité ?","Si le Prix de l’échec a déjà été traité pour ce lot, ne le compte pas à nouveau.");
    const simultaneous=b("Un seul lot de retrait ?","Regroupe les pièces retirées simultanément. Pour un nouveau retrait, assure-toi que les conséquences du précédent sont réglées et que les ministres observés sont à jour.");
    const complete=b("Retrait achevé et liste complète ?","Vérifie toutes les pièces du lot, pas seulement celles annoncées.");
    const stub={...base,intent:"price",duchyPresent,unresolved,simultaneous,complete,pieces:null,ministersComplete:null,ministers:null,cultPresent:null,handCount:null};
    if(duchyPresent!==true||unresolved!==true||simultaneous!==true||complete!==true)return finish(stub);
    const buildings=n("Bâtiments du Duché retirés","Compte les Marchés et Citadelles uniquement, chacun une fois ; un Tunnel est un jeton.",6);
    if(buildings===null)return stop("Confirme les bâtiments effectivement retirés.");
    const pieces=Array.from({length:buildings},(_,i)=>({id:`building-${i+1}`,owner:"duchy",kind:"duchyBuilding",removed:true}));
    if(!buildings)return finish({...stub,pieces});
    const ministersComplete=b("Tous les ministres ralliés identifiés ?","Regarde les cartes ralliées au-dessus du plateau. Confirme que chaque ministre rallié a sa couronne correspondante et compte chaque carte une fois.");
    const total=n("Ministres ralliés","Nombre de cartes ralliées distinctes ; numérote-les de gauche à droite.",9);
    if(total===null||ministersComplete!==true)return finish({...stub,pieces,ministersComplete});
    const ministers=[];
    for(let j=1;j<=total;j++){
      const rank=c(`Ministre ${j} : rang`,`Lis le rang imprimé du ministre ${j}, dans l’ordre choisi.`,[["lord","Seigneur"],["noble","Noble"],["squire","Écuyer"]]);
      // Complete list attestation includes the corresponding crowns; use one
      // numbered member per observed card, not a client-provided arbitrary ID.
      ministers.push({id:`Ministre ${j}`,rank,swayed:true,crown:true});
    }
    const cultPresent=b("Culte en jeu ?","La présence du Culte modifie la destination d’une carte défaussée.");
    const handCount=n("Cartes en main du Duché","Compte sans montrer ni identifier les cartes.");
    // Opaque ID schema disallows spaces: use stable numbered slots.
    return finish({...stub,pieces,ministersComplete,ministers:ministers.map((m,i)=>({...m,id:`ministre-${i+1}`})),cultPresent,handCount});
  }catch(e){if(e instanceof Ask)return {q:e.q};return {result:{status:"clarify",message:"Observations incompatibles avec ce parcours."}};}
}
const make=(version:RootAtomicVersion,question:string,description:string):Rule=>({
 key:"root",bggId:237182,version,edition:"root-vf-2023",editionLabel:"La Loi de Root VF, 3 août 2023",name:"Root",question,description,
 closeLabel:"Clôturer la vérification",closedTitle:"Vérification clôturée",closedMessage:"Consultation clôturée. Aucun effet de jeu appliqué.",
 next(facts){const w=walk(version,facts);return "q" in w?w.q:null;},
 evaluate(facts){const w=walk(version,facts);return "result" in w?w.result:{status:"not-ready",message:"Confirme les observations demandées."};}
});
export const rootAtomicRules=[
 make("root-outcast-r46","Parias et Âmes perdues","Déterminer les Parias, ou la destination d’une carte."),
 make("root-acolytes-r46","Comment obtenir ou récupérer des Acolytes ?","Vengeance, Sacrifice et reprise d’une carte révélée."),
 make("root-price-r46","Quel ministre perd le Duché ?","Un seul lot de retraits simultanés et les ministres actuellement ralliés.")
] as const;
