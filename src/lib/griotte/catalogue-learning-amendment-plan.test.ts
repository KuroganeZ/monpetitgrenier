import {describe,it,expect} from "vitest";
import fixture from "../../../e2e/fixtures/learning-pack/apprentissage.json";
import {guideLearningSchema} from "@/lib/validation/guide-learning";
import {canonicalGuideSha} from "./consultation-pin";
import {assertLearningAmendment} from "./catalogue-learning-amendment-plan";
import {migrateReviewedLearningProgress,reviewedLearningAmendment,learningKey} from "@/lib/rules-guide/learning";
function beforePack(){
 const raw=structuredClone(fixture);raw.version="andromeda-v1-illustre-relue";
 raw.configurations=[1,2,3].map(i=>({...structuredClone(raw.configurations[0]),id:"unite-"+i,etapes:raw.configurations[0].etapes.map((s,j)=>({...structuredClone(s),id:j===0?"unity-launch":s.id}))}));
 return guideLearningSchema.parse(raw);
}
function cases(){
 const a=beforePack(),b=structuredClone(a);b.version="andromeda-v1-r54-proposition-pv";
 const changes=b.configurations.map(c=>{const before=a.configurations.find(x=>x.id===c.id)!.etapes[0],after=c.etapes[0];after.exercice={...after.exercice!,question:"Synthetic new quiz."};return {configuration:c.id,step:after.id,oldExercise:before.exercice,newExercise:after.exercice,oldStepSha:canonicalGuideSha(before),newStepSha:canonicalGuideSha(after),source:{id:"fixture",page:1,section:"Fixture"},reserve:"Fixture"};});
 return {a,b,m:{r53LearningSha:canonicalGuideSha(a),amendedLearningSha:canonicalGuideSha(b),fromVersion:a.version,toVersion:b.version,changes,scope:"Synthetic three exercises"}};
}
describe("Separate learning amendment and migration (synthetic only)",()=>{
 it("binds only the three reviewed exercise replacements plus version",()=>{
  const {a,b,m}=cases();expect(()=>assertLearningAmendment(a,b,m)).not.toThrow();
  for(const tweak of [(x:typeof b)=>{x.configurations[0].etapes[0].actions=["Changed action"];},(x:typeof b)=>{x.configurations[0].materiel[0].titre="Changed material";},(x:typeof b)=>{x.configurations[1].etapes[1].titre="Changed step";},(x:typeof b)=>{x.configurations[0].etapes[0].id="other";}]){
   const bad=structuredClone(b);tweak(bad);expect(()=>assertLearningAmendment(a,bad,{...m,amendedLearningSha:canonicalGuideSha(bad)})).toThrow();
  }
 });
 it("invalidates old quiz answer/completion only, preserves material and other steps",()=>{
  const {a,b}=cases(),c=b.configurations[0],correct=c.etapes[0].exercice!.choix.find(x=>x.correct)!.id;
  const raw=JSON.stringify({checked:[c.materiel[0].id],completed:[c.etapes[0].id,c.etapes[1].id],active:c.etapes[1].id,started:true,answers:{[c.etapes[0].id]:correct}});
  const m=migrateReviewedLearningProgress(raw,c,b.version)!;
  expect(m.checked).toEqual([c.materiel[0].id]);expect(m.completed).toEqual([c.etapes[1].id]);expect(m.answers).not.toHaveProperty("unity-launch");expect(m.active).toBe("unity-launch");expect(m.started).toBe(true);
  expect(learningKey("/fixture",a.version,c.id)).not.toEqual(learningKey("/fixture",b.version,c.id));
  expect(migrateReviewedLearningProgress(raw,c,"unrelated-version")).toBeNull();
  expect(migrateReviewedLearningProgress(null,c,b.version)).toBeNull();
  expect(reviewedLearningAmendment(b.version,"other")?.changedStep).toBeNull();
 });
});
