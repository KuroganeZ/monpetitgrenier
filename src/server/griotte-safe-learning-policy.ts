import "server-only";
import { z } from "zod";
import { canonicalGuideSha, CONSULTATION_REGISTRY } from "@/lib/griotte/consultation-pin";
import { learningVisuals } from "@/lib/rules-guide/learning";
import { guideLearningSchema, learningIdSchema, type GuideLearning } from "@/lib/validation/guide-learning";
import type { SafeAuthority } from "./griotte-safe-projection";
const sha=z.string().regex(/^[a-f0-9]{64}$/);
const assetSchema=z.strictObject({assetId:learningIdSchema,sha256:sha,bytes:z.number().int().positive().max(8*1024*1024),largeur:z.number().int().positive().max(8192),hauteur:z.number().int().positive().max(8192)});
const manifestSchema=z.strictObject({format:z.literal("arcs-base-learning-v1"),authoritySha:sha,guideSha:sha,sourceSha:sha,originalLearningSha:sha,learningSha:sha,sourceReviewSha:sha,assets:z.array(assetSchema).length(43),pack:guideLearningSchema});
export type SafeLearningManifest=z.infer<typeof manifestSchema>;
export type SafeLearningAsset=z.infer<typeof assetSchema>;
const identical=(a:unknown,b:unknown)=>canonicalGuideSha(a)===canonicalGuideSha(b);
function safeReferenceTree(input:unknown):boolean{
 if(Array.isArray(input))return input.every(safeReferenceTree);
 if(!input||typeof input!=="object")return true;
 const fields=input as Record<string,unknown>;
 if(Object.hasOwn(fields,"url"))return false;
 if(Object.hasOwn(fields,"reference")&&Object.hasOwn(fields,"titre")){
  if(fields.edition!=="Base · VF août 2024"||fields.titre!=="Arcs — Livret de règles VF, août 2024 (traduction FRoot Lab’)")return false;
 }
 return Object.values(fields).every(safeReferenceTree);
}
// The pinned private manifest is an editorial projection, never a public
// copy of the raw guide. Preserve the actual progress namespace/coordinates
// and original images, while allowing independently reviewed text corrections.
export function approveSafeLearning(raw:unknown,pin:string|undefined,authority:SafeAuthority,original:unknown):SafeLearningManifest|null{
 try{
  if(!pin||!sha.safeParse(pin).success||canonicalGuideSha(raw)!==pin)return null;
  const parsed=manifestSchema.safeParse(raw),prior=guideLearningSchema.safeParse(original);
  if(!parsed.success||!prior.success)return null;
  const m=parsed.data,o=prior.data,p=m.pack;
  if(authority.edition!=="arcs-vf-2024-base"||authority.gameBggId!==359871||m.authoritySha!==canonicalGuideSha(authority)||
     m.guideSha!==authority.guideSha||m.sourceSha!==CONSULTATION_REGISTRY.arcs.sourceSha||
     !authority.sources.some(s=>s.sha256===m.sourceSha)||
     m.originalLearningSha!==canonicalGuideSha(original)||m.learningSha!==canonicalGuideSha(p)||
     p.version!==o.version||p.configurations.length!==3||o.configurations.length!==3||
     !safeReferenceTree(p)||!identical(p.configurations.map(c=>c.joueurs),[2,3,4]))return null;
  for(const [i,c] of p.configurations.entries()){
   const old=o.configurations[i];
   if(c.id!==old.id||c.id!==`arcs-base-${c.joueurs}-joueurs`||c.joueurs!==old.joueurs||c.mode!==old.mode||
      c.mode!=="Session unique · base, sans module"||c.modules?.length!==0||c.factions?.length||
      c.etapes.length!==[24,23,23][i]||c.materiel.length!==19||c.etapes.length!==old.etapes.length||
      !identical(c.materiel,old.materiel)||!identical(c.refsMateriel,old.refsMateriel)||c.label!==old.label||c.materielIntro!==old.materielIntro)return null;
   for(const [j,l] of c.etapes.entries()){
    const s=old.etapes[j];
    if(l.id!==s.id||l.phase!==s.phase||l.titre!==s.titre||l.objectif!==s.objectif||
       !identical(l.materiel??[],s.materiel??[])||!identical(l.visuels??[],s.visuels??[])||
       !!l.exercice!==!!s.exercice)return null;
    if(l.exercice&&!identical(l.exercice.choix.map(a=>[a.id,a.correct]),s.exercice?.choix.map(a=>[a.id,a.correct])))return null;
   }
  }
  const visuals=learningVisuals(p),oldVisuals=learningVisuals(o);
  if(visuals.size!==43||oldVisuals.size!==43||new Set(m.assets.map(a=>a.assetId)).size!==43)return null;
  for(const a of m.assets){
   const v=visuals.get(a.assetId),old=oldVisuals.get(a.assetId);
   if(!v||!old||!identical(v,old)||v.largeur!==a.largeur||v.hauteur!==a.hauteur)return null;
  }
  return m;
 }catch{return null;}
}
export type SafeLearningDto={pack:GuideLearning};
