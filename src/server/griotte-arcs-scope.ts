import "server-only";
import {z} from "zod";
import {canonicalGuideSha} from "@/lib/griotte/consultation-pin";
import {authorizeQualificationPack,qualificationGuideValid,arcsHsQualificationValid,qualifiedFragments,type PackAuthority} from "@/lib/griotte/qualification-pack";
import type {RulesGuide} from "@/lib/validation/rules-guide";
import type {Declared} from "@/lib/griotte/consultation-policy";

const slug=z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/),hash=z.string().regex(/^[a-f0-9]{64}$/);
const disposition=z.enum(["replaced-setup","inventory-only","guild-sensitive-default","general-default"]);
const envelope=z.strictObject({
 format:z.literal("arcs-hs-scope-v1"),base:z.unknown(),scopeReviewSha:hash,
 entries:z.array(z.strictObject({card:slug,level:z.enum(["essentiel","detail"]),index:z.number().int().min(0).max(999),sha256:hash,disposition})).min(1).max(512),
 setup:z.array(z.strictObject({text:z.string().min(12).max(1200).refine(t=>!/[<>]|\[\[/.test(t)),pages:z.array(z.number().int().min(4).max(21)).min(1).max(3)})).length(5)
});
const guildSensitive=new Set(["cour","prelude","raid","outrage","score-ambitions"]);
const expectedDisposition=(id:string)=>id==="installation"?"replaced-setup":id==="materiel-base"?"inventory-only":guildSensitive.has(id)?"guild-sensitive-default":"general-default";
const generalNote="Règle générale en Héros & Savoirs, hors modification par une carte. Les cartes peuvent changer ces règles : vérifie leur texte pour trancher un cas particulier. Les pouvoirs non qualifiés ne sont pas interprétés ici.";
export function hsScopeNote(kind:z.infer<typeof disposition>){
 return kind==="inventory-only"?"Inventaire du matériel commun uniquement, pas la liste complète de Héros & Savoirs.":kind==="guild-sensitive-default"?generalNote+" Les Savoirs ne sont pas des Guildes : ils ne peuvent pas être volés ni comptés pour les ambitions.":generalNote;
}
export function authorizeArcsSafePack(raw:unknown,a:PackAuthority,guide:RulesGuide){
 // Existing v1 is unchanged; scope envelope can only grant the exact newly
 // pinned projection, not alter the original card gates or campaign policy.
 const original=authorizeQualificationPack(raw,a);
 if(original)return qualificationGuideValid(original,guide)&&arcsHsQualificationValid(original)?{pack:original,scope:null}:null;
 const parsed=envelope.safeParse(raw);if(!parsed.success||canonicalGuideSha(parsed.data)!==a.packSha)return null;
 const scope=parsed.data,p=authorizeQualificationPack(scope.base,{...a,packSha:canonicalGuideSha(scope.base)});
 if(!p||!qualificationGuideValid(p,guide)||!arcsHsQualificationValid(p))return null;
 const all=p.cards.filter(c=>c.module==="base").flatMap(c=>c.fragments.map(f=>({card:c.id,...f})));
 const keys=scope.entries.map(e=>e.card+":"+e.level+":"+e.index);
 if(all.length!==scope.entries.length||new Set(keys).size!==keys.length||scope.entries.some(e=>e.disposition!==expectedDisposition(e.card)||!all.some(f=>f.card===e.card&&f.level===e.level&&f.index===e.index&&f.sha256===e.sha256)))return null;
 const expectedPages=[[4],[4],[5],[21],[5]];
 if(scope.setup.some((s,i)=>JSON.stringify(s.pages)!==JSON.stringify(expectedPages[i])))return null;
 // Reject a block or fiche explicitly scoped to another mode; never override
 // a guide-level condition under the new documentary extension.
 for(const e of scope.entries){
  const f=guide.fiches.find(f=>f.id===e.card),b=f?.[e.level][e.index];
  if(!f||!b||((f.modes&&!f.modes.includes("heros-savoirs"))||(b.modes&&!b.modes.includes("heros-savoirs")))&&e.disposition!=="replaced-setup")return null;
 }
 return {pack:p,scope};
}
export function hsCommonCandidates(approved:NonNullable<ReturnType<typeof authorizeArcsSafePack>>,facts:Declared,guide:RulesGuide){
 if(!approved.scope||facts.mode!=="heros-savoirs"||facts["module:options"]!==true||facts["module:campagne"]!==false||facts["module:lars"]!==false||facts.profil!==true||![2,3,4].includes(Number(facts.joueurs)))return [];
 const p=approved.pack,scope=approved.scope;
 // Evaluate original, already certified base gates in their own reference
 // context, then emit only the separately scoped exact reviewed fragments.
 const reference:Declared={joueurs:facts.joueurs,mode:"standard","module:options":false,"module:campagne":false,"module:lars":false,profil:true};
 return p.cards.filter(c=>c.module==="base"&&c.id!=="installation").flatMap(card=>{
  const original=qualifiedFragments(p,card.id,reference,guide);if(!original)return [];
  const fragments=original.filter(({fragment})=>scope.entries.some(e=>e.card===card.id&&e.level===fragment.level&&e.index===fragment.index&&e.sha256===fragment.sha256&&e.disposition!=="replaced-setup"));
  return fragments.length===original.length&&fragments.length?[{card,fragments,scopeNote:hsScopeNote(expectedDisposition(card.id))}]:[];
 });
}
