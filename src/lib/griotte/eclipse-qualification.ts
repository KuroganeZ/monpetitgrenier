// R47D private prototype: a new Eclipse guide never inherits H24 privileges.
// The operator must pin both guide and qualification digest separately. This
// is a deliberately bounded first scope (Terriens, base, no optional portals).
import { CONSULTATION_REGISTRY, canonicalGuideSha, type ConsultationPin } from "./consultation-pin";
import { matchDependencies, type Declared } from "./consultation-policy";
import { qualificationGuideValid, validQualificationFacts, type AuthorizedPack } from "./qualification-pack";
import type { RulesGuide } from "@/lib/validation/rules-guide";

export const ECLIPSE_STANDARD_REQUIRES=[
 {key:"joueurs",values:[2,3,4,5,6]},
 {key:"mode",values:["standard"]},
 {key:"profil",values:[true]},
] as const;
const CONTEXT=[
 {key:"joueurs",kind:"integer",min:2,max:6},
 {key:"mode",kind:"enum",values:["standard"]},
 {key:"profil",kind:"boolean"}
] as const;

// No different guide, source, operator or game may reuse an activation.
export function eclipseActivationDigest(gameId:string, guideSha:string, packSha:string):string{
 return canonicalGuideSha({edition:CONSULTATION_REGISTRY.eclipse.edition,gameId,guideSha,packSha,sourceSha:CONSULTATION_REGISTRY.eclipse.sourceSha});
}
export function eclipseV1Allowed(gameId:string, guide:RulesGuide, pack:AuthorizedPack|null, approved:string|undefined):boolean{
 if(!pack||!approved||!(/^[a-f0-9]{64}$/).test(approved)||pack.edition!==CONSULTATION_REGISTRY.eclipse.edition||
    pack.gameBggId!==CONSULTATION_REGISTRY.eclipse.bggId||pack.guideId!==CONSULTATION_REGISTRY.eclipse.guideId||
    pack.sources.length!==1||pack.sources[0].sha256!==CONSULTATION_REGISTRY.eclipse.sourceSha||
    pack.guideSha===CONSULTATION_REGISTRY.eclipse.guideSha||
    !qualificationGuideValid(pack,guide)||!pack.cards.some(c=>c.review.status==="reviewed")||
    pack.modules.length!==1||pack.modules[0]!=="base"||pack.factions.length||
    pack.context.length!==CONTEXT.length||CONTEXT.some(x=>!pack.context.some(y=>canonicalGuideSha(x)===canonicalGuideSha(y)))||
    pack.globalRequires.length!==ECLIPSE_STANDARD_REQUIRES.length||
    ECLIPSE_STANDARD_REQUIRES.some(r=>!pack.globalRequires.some(x=>x.key===r.key&&x.values.length===r.values.length&&x.values.every(v=>(r.values as readonly unknown[]).includes(v))))||
    pack.cards.some(c=>c.module!=="base"||c.faction))return false;
 return eclipseActivationDigest(gameId,pack.guideSha,canonicalGuideSha(pack))===approved;
}
export function eclipseV1LegacyPin(pin:ConsultationPin,guideSha:string):ConsultationPin {
 // Empty legacy tranche is intentional; v1 is the only source of permission.
 return {...pin,guideSha,tranche:{}} as ConsultationPin;
}
export function eclipseV1ProfileGate(pack:AuthorizedPack,facts:Declared){
 if(!validQualificationFacts(pack,facts))return {state:"incompatible" as const,missing:[]};
 return matchDependencies(ECLIPSE_STANDARD_REQUIRES,facts);
}
