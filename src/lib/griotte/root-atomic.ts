// Closed, prospective observations only. Never applies game effects.
import { z } from "zod";

export const ROOT_ATOMIC_SOURCE="3f39e38b241b794c1e19b44506efeb1ed1ec43a3a28d8de01ee517dc1220ac50";
const color=z.enum(["fox","rabbit","mouse"]);
const suit=z.enum(["fox","rabbit","mouse","bird"]);
const maybe=<T extends z.ZodType>(t:T)=>t.nullable();
const flag=maybe(z.boolean());
const count=maybe(z.number().int().min(0).max(1000));
const reserveCount=maybe(z.number().int().min(0).max(25));
const id=z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const base={confirmed:flag,externalEffect:flag};
const context={...base,cultPresent:flag,ownTurn:flag};
const outcast=z.strictObject({...context,intent:z.literal("outcast"),step:flag,pile:maybe(z.enum(["lostSouls","commonDiscard"])),complete:flag,previous:maybe(color),fox:count,rabbit:count,mouse:count,bird:count.optional(),total:count.optional()});
const route=z.strictObject({...base,intent:z.literal("route"),cultPresent:flag,step:maybe(z.enum(["spent","clear"])),card:maybe(z.enum(["ordinary","domination"])),observed:flag});
const vengeance=z.strictObject({...base,intent:z.literal("vengeance"),cultPresent:flag,observed:flag,unresolved:flag,battle:flag,role:maybe(z.enum(["attacker","defender"])),owner:maybe(z.enum(["cult","other"])),kind:maybe(z.enum(["warrior","other"])),piece:id,quantity:maybe(z.number().int().min(1).max(25)).optional(),batchComplete:flag.optional(),pieceIds:z.array(id).min(1).max(25).optional()});
const sacrifice=z.strictObject({...context,intent:z.literal("sacrifice"),daylight:flag,card:id,suit:maybe(suit),zone:maybe(z.enum(["hand","revealed","lostSouls","discard","other"])),firstUse:flag,reserve:reserveCount,prior:z.array(id).max(100).optional()});
const retake=z.strictObject({...context,intent:z.literal("retake"),step:flag,card:id,zone:maybe(z.enum(["hand","revealed","lostSouls","discard","other"])),revealedThisTurn:flag});
const rank=z.enum(["lord","noble","squire"]);
const piece=z.strictObject({id,owner:maybe(z.enum(["duchy","other"])),kind:maybe(z.enum(["market","citadel","duchyBuilding","tunnel","other"])),removed:flag});
const minister=z.strictObject({id,rank:maybe(rank),swayed:flag,crown:flag});
const price=z.strictObject({...base,intent:z.literal("price"),duchyPresent:flag,complete:flag,simultaneous:flag,unresolved:flag,pieces:z.array(piece).max(100).nullable(),ministersComplete:flag,ministers:z.array(minister).max(9).nullable(),cultPresent:flag,handCount:count});
export const rootAtomicSchema=z.discriminatedUnion("intent",[outcast,route,vengeance,sacrifice,retake,price]);
export type RootObservation=z.infer<typeof rootAtomicSchema>;
type Code="classified"|"obligatory_destination"|"eligible"|"ineligible"|"target_set"|"not_applicable"|"needs_fact"|"invalid"|"conflict"|"not_ready"|"unsupported_variant"|"partial_effect_not_qualified"|"idempotent_already_resolved";
export type AtomicDecision={code:Code;message:string;calculation:string;sections:string;pages:string;value?:unknown;applied:false};
const decide=(code:Code,message:string,calculation="",sections="",pages="",value?:unknown):AtomicDecision=>({code,message,calculation,sections,pages,value,applied:false});
const need=(message:string)=>decide("needs_fact",message);
const conflict=(message:string)=>decide("conflict",message);
const closed=(message:string)=>decide("idempotent_already_resolved",message);
const nr=(message:string)=>decide("not_ready",message);
const no=(message:string,refs:string,pages:string)=>decide("not_applicable",message,"La condition de cette règle n’est pas remplie.",refs,pages);
const duplicate=(values:string[])=>new Set(values).size!==values.length;
const colors={fox:"Renard",rabbit:"Lapin",mouse:"Souris"} as const;
const rankValue={lord:3,noble:2,squire:1};
const rankName={lord:"Seigneur",noble:"Noble",squire:"Écuyer"};
export function evaluateRootAtomic(raw:unknown):AtomicDecision{
  const parsed=rootAtomicSchema.safeParse(raw);
  if(!parsed.success) return decide("invalid","Les observations sont mal formées.");
  const f=parsed.data;
  // Validate redundant observations even when a later gate would refuse.
  if(f.intent==="outcast"&&f.total!=null&&f.bird!=null&&f.fox!==null&&f.rabbit!==null&&f.mouse!==null&&f.fox+f.rabbit+f.mouse+f.bird!==f.total)
    return conflict("Le total ne correspond pas au nombre de cartes comptées.");
  if(f.intent==="sacrifice"&&(duplicate(f.prior??[])||(f.zone==="hand"&&(f.firstUse===false||f.prior?.includes(f.card)))||(f.zone==="revealed"&&f.firstUse===true)))
    return conflict("La même carte ne peut pas être simultanément en main et déjà révélée ce Jour.");
  if(f.intent==="vengeance"&&((f.battle===false&&f.role!==null)||(f.pieceIds&&duplicate(f.pieceIds))||
    (f.pieceIds&&f.quantity!=null&&f.pieceIds.length!==f.quantity)))
    return conflict("Le contexte du combat ou le nombre de guerriers observés se contredit.");
  if(f.intent==="price"&&((f.pieces&&duplicate(f.pieces.map(p=>p.id)))||(f.ministers&&duplicate(f.ministers.map(m=>m.id)))||
    f.ministers?.some(m=>m.swayed===false&&m.crown===true)||f.ministers?.some(m=>m.swayed===true&&m.crown===false)||
    ["lord","noble","squire"].some(r=>(f.ministers?.filter(m=>m.rank===r).length??0)>3)||
    (f.pieces?.filter(p=>p.owner==="duchy"&&p.removed&&["market","citadel","duchyBuilding"].includes(p.kind??"")).length??0)>6))
    return conflict("Les pièces, les ministres ou les couronnes observés se contredisent.");
  if(f.confirmed!==true)return nr("Confirme la situation actuelle.");
  if(f.externalEffect!==false)return decide("unsupported_variant","Un effet extérieur non vérifié peut modifier cette règle. Griotte ne tranche pas.");
  switch(f.intent){
    case "outcast":{
      const refs="§ 10.2.6, § 10.4.1",pages="10";
      if(f.cultPresent===false)return no("Le Culte n’est pas en jeu.",refs,pages);
      if(f.cultPresent!==true||f.ownTurn!==true||f.step!==true)return nr("Vérifie que c’est l’Aurore du Culte, étape de définition des Parias.");
      if(f.pile!=="lostSouls")return nr("Compte uniquement les Âmes perdues, pas la défausse habituelle.");
      if(f.complete!==true||f.previous===null||f.fox===null||f.rabbit===null||f.mouse===null)return need("Confirme l’ancienne couleur et les trois compteurs complets hors Oiseaux.");
      if(f.total!=null&&f.bird==null)return need("Confirme le nombre d’Oiseaux pour vérifier le total déclaré.");
      const values={fox:f.fox,rabbit:f.rabbit,mouse:f.mouse};
      const max=Math.max(...Object.values(values)), winners=(Object.keys(values) as (keyof typeof values)[]).filter(k=>values[k]===max);
      const next=winners.length===1?winners[0]:f.previous;
      const face=winners.length!==1||next===f.previous?"hated":"normal";
      return decide("classified",`Parias : ${colors[next]} · face ${face==="hated"?"Haïs":"Parias"}.`,`Renard ${f.fox} · Lapin ${f.rabbit} · Souris ${f.mouse}. ${winners.length!==1?"Égalité au maximum : ancienne couleur conservée.":next===f.previous?"Même couleur : Haïs.":"Nouvelle majorité stricte : face Parias."} Les Oiseaux sont ignorés. Le vidage vient ensuite.`,refs,pages,{color:next,face,clearSouls:false});
    }
    case "route":{
      const refs="§ 10.2.6, § 10.4.2, § 3.3.3",pages="3, 10";
      if(f.cultPresent===null||f.step===null||f.card===null||f.observed!==true)return need("Confirme l’étape, la présence du Culte et le type de carte.");
      if(f.step==="clear"&&!f.cultPresent)return no("Sans Culte, il n’y a pas de pile Âmes perdues à vider.",refs,pages);
      const destination=f.step==="spent"&&f.cultPresent?"lostSouls":f.card==="domination"?"availableDomination":"commonDiscard";
      return decide("obligatory_destination",destination==="lostSouls"?"Place la carte dans les Âmes perdues.":destination==="availableDomination"?"La carte Domination devient disponible à côté du plateau.":"Place la carte dans la défausse habituelle.","Cette destination concerne uniquement la carte observée.",refs,pages,{destination});
    }
    case "vengeance":{
      const refs="§ 10.2.3 ; § 1.5.2–3",pages="2, 10";
      if(f.unresolved===false)return closed("Ce retrait a déjà été traité.");
      if(f.cultPresent===false)return no("Le Culte n’est pas en jeu.",refs,pages);
      if(f.observed!==true||f.unresolved!==true)return nr("Confirme le retrait réellement observé et non résolu.");
      if(f.cultPresent!==true||f.battle===null||f.owner===null||f.kind===null)return need("Confirme le contexte et le propriétaire de la pièce.");
      if(!f.battle||f.owner!=="cult"||f.kind!=="warrior"||f.role==="attacker")return no("Pas de Vengeance pour cette pièce.",refs,pages);
      if(f.role!=="defender")return need("Confirme que le Culte défendait.");
      if(f.quantity===null||(f.quantity!==undefined&&f.batchComplete!==true)||(f.pieceIds&&f.quantity===undefined))return need("Confirme la liste complète des guerriers du Culte retirés dans ce lot, sans doublon.");
      const amount=f.quantity??1;
      return decide("obligatory_destination",amount===1?"Ce guerrier du Culte va dans la case Acolytes, pas dans sa réserve.":`Ces ${amount} guerriers du Culte vont dans la case Acolytes, pas dans sa réserve.`,`${amount} guerrier(s) du Culte retiré(s) en défendant : ${amount} Acolyte(s).`,refs,pages,{destination:"acolytes",amount});
    }
    case "sacrifice":{
      const refs="§ 10.5, § 10.5.4, § G.1.27, § G.1.32, § 1.5.4",pages="2, 11, 22";
      if(f.cultPresent===false)return no("Le Culte n’est pas en jeu.",refs,pages);
      if(f.cultPresent!==true||f.ownTurn!==true||f.daylight!==true)return nr("Le Sacrifice appartient au Jour du Culte.");
      if(f.suit===null||f.zone===null||f.firstUse===null)return need("Confirme la couleur, la zone et l’usage de cette carte.");
      if(f.suit!=="bird"||f.zone!=="hand"||!f.firstUse)return decide("ineligible","Cette carte ne permet pas de réaliser ce Sacrifice.","Il faut une carte Oiseau disponible en main, non utilisée pour un autre rituel ce Jour.",refs,pages);
      if(f.reserve===null)return need("Vérifie la réserve du Culte.");
      if(f.reserve===0)return decide("partial_effect_not_qualified","Aucun guerrier disponible : aucun Acolyte ne peut être ajouté. La légalité complète de révéler la carte sans effet n’est pas qualifiée.","0 guerrier en réserve.",refs,pages,{amount:0});
      return decide("eligible","Tu peux révéler cette carte Oiseau pour placer un guerrier de la réserve dans la case Acolytes.","Si tu réalises le rituel : +1 Acolyte, −1 guerrier en réserve ; carte révélée, non réutilisable ce Jour.",refs,pages,{amount:1});
    }
    case "retake":{
      const refs="§ 10.6.1 ; § G.1.32",pages="11, 22";
      if(f.cultPresent===false)return no("Le Culte n’est pas en jeu.",refs,pages);
      if(f.cultPresent!==true||f.ownTurn!==true||f.step!==true)return nr("Vérifie l’étape de reprise au Crépuscule du Culte.");
      if(f.zone===null)return need("Où se trouve actuellement la carte ?");
      if(f.zone!=="revealed")return no("Cette carte n’est pas dans l’aire de cartes révélées : ne la récupère pas par cette règle.",refs,pages);
      if(f.revealedThisTurn!==true)return need("Confirme que la carte a été révélée durant ce tour.");
      return decide("obligatory_destination","Reprends cette carte révélée en main.","Elle pourra être réutilisée lors d’un prochain tour sous ses conditions normales.",refs,pages,{destination:"hand"});
    }
    case "price":{
      const refs="§ 12.2.3 ; § 1.5.4 ; § 4.3.4",pages="2, 4, 12";
      if(f.unresolved===false)return closed("Cet événement a déjà été traité.");
      if(f.duchyPresent===false)return no("Le Duché n’est pas en jeu.",refs,pages);
      if(f.duchyPresent!==true||f.unresolved!==true||f.complete!==true||f.simultaneous!==true||f.pieces===null||f.pieces.some(p=>p.removed!==true||p.owner===null||p.kind===null))
        return nr("Confirme un retrait achevé, un seul lot simultané et la liste complète de ses pièces.");
      if(!f.pieces.some(p=>p.owner==="duchy"&&(p.kind==="market"||p.kind==="citadel"||p.kind==="duchyBuilding")))return no("Aucun bâtiment du Duché retiré : pas de Prix de l’échec.",refs,pages);
      if(f.ministersComplete!==true||f.ministers===null||f.ministers.some(m=>m.swayed!==true||m.rank===null||m.crown===null))return need("Confirme tous les ministres ralliés et leurs rangs/couronnes.");
      if(f.ministers.length===0)return decide("partial_effect_not_qualified","Le Prix de l’échec se déclenche, mais aucun ministre n’est rallié. Les conséquences résiduelles ne sont pas qualifiées.","Une occurrence du déclenchement.",refs,pages,{trigger:true});
      const max=Math.max(...f.ministers.map(m=>rankValue[m.rank!]));
      const targets=f.ministers.filter(m=>rankValue[m.rank!]===max);
      const names=targets.map(m=>m.id).join(", ");
      const route=f.cultPresent===true?" Si une carte est défaussée, elle va aux Âmes perdues, même Domination.":f.cultPresent===false?" Si une carte Domination est défaussée, elle devient disponible ; sinon défausse habituelle.":" Vérifie si le Culte est en jeu avant de choisir la destination.";
      const hand=f.handCount===0?" La main est vide : aucun mouvement de carte n’est possible ; le reste de la résolution n'est pas entièrement qualifié.":" Puis une carte au hasard est à défausser ; Griotte ne choisit pas cette carte.";
      return decide("target_set",`Prix de l’échec : ${targets.length===1?"reprends le ministre":"choisis parmi les ministres"} de rang ${rankName[targets[0].rank!]}. ${names}.`,`Un seul déclenchement pour ce lot. Le ministre choisi retourne parmi les non-ralliés, sa couronne est retirée définitivement.${hand}${route}`,refs+" ; § 10.2.6 ; § 3.3.3",pages+", 3, 10",{ids:targets.map(m=>m.id),triggerCount:1});
    }
  }
}
