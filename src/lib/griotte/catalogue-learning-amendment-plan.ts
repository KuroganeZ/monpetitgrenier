// Separate R54 pedagogical amendment. Exactly three approved exercises and a
// new version; no rule-card, reference, asset or other step may change.
import {z} from "zod";
import {canonicalGuideSha} from "./consultation-pin";
import {r53Id,r53Sha,r53Target,r53BackupEvidence,r53Digest} from "./catalogue-production-plan";
import {r54ValueSha} from "./catalogue-qualification-plan";
import {guideLearningSchema,learningManifestSchema,type GuideLearning} from "@/lib/validation/guide-learning";
import {learningVisuals} from "@/lib/rules-guide/learning";
import type {RulesGuide} from "@/lib/validation/rules-guide";
type LearningManifest=z.infer<typeof learningManifestSchema>;

const id=z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100);
const change=z.strictObject({configuration:id,step:id,oldExercise:z.unknown(),newExercise:z.unknown(),oldStepSha:r53Sha,newStepSha:r53Sha,source:z.strictObject({id:z.string().min(1).max(100),page:z.number().int().positive(),section:z.string().min(1).max(1000)}),reserve:z.string().min(1).max(1000)});
export const r54LearningAmendment=z.strictObject({r53LearningSha:r53Sha,amendedLearningSha:r53Sha,fromVersion:id,toVersion:id,changes:z.array(change).length(3),scope:z.string().min(1).max(1500)}).superRefine((a,ctx)=>{
 const fail=(m:string)=>ctx.addIssue({code:"custom",message:m});
 if(a.fromVersion!=="andromeda-v1-illustre-relue"||a.toVersion!=="andromeda-v1-r54-proposition-pv"||a.r53LearningSha===a.amendedLearningSha)fail("Exact reviewed learning version boundary required.");
 if(!["unite-1","unite-2","unite-3"].every(id=>a.changes.some(c=>c.configuration===id&&c.step==="unity-launch")))fail("Only the three reviewed Unity exercises may change.");
 if(new Set(a.changes.map(c=>c.configuration)).size!==3||a.changes.some(c=>c.oldStepSha===c.newStepSha||r54ValueSha(c.oldExercise)===r54ValueSha(c.newExercise)))fail("Exactly three distinct reviewed exercise changes required.");
});
export type R54LearningAmendment=z.infer<typeof r54LearningAmendment>;
const same=(a:unknown,b:unknown)=>r54ValueSha(a)===r54ValueSha(b);
export function assertLearningAmendment(before:GuideLearning,after:GuideLearning,raw:unknown){
 const a=r54LearningAmendment.parse(raw);
 if(before.version!==a.fromVersion||after.version!==a.toVersion||canonicalGuideSha(before)!==a.r53LearningSha||canonicalGuideSha(after)!==a.amendedLearningSha)throw Error("Exact reviewed learning version/digest required.");
 const projected=structuredClone(before);projected.version=a.toVersion;
 for(const d of a.changes){
  const cfg=projected.configurations.find(x=>x.id===d.configuration),n=after.configurations.find(x=>x.id===d.configuration);
  const old=cfg?.etapes.find(x=>x.id===d.step),next=n?.etapes.find(x=>x.id===d.step);
  if(!old||!next||!old.exercice||!next.exercice||canonicalGuideSha(old)!==d.oldStepSha||canonicalGuideSha(next)!==d.newStepSha||!same(old.exercice,d.oldExercise)||!same(next.exercice,d.newExercise))throw Error("Unapproved exercise/step identity or digest.");
  // Replace only the explicitly reviewed exercise; all other fields unchanged.
  old.exercice=structuredClone(next.exercice);
 }
 if(!same(guideLearningSchema.parse(projected),after)||!same([...learningVisuals(before)],[...learningVisuals(after)]))throw Error("Non-exercise learning, visual or progression IDs changed.");
 return a;
}
export function assertLearningGuideOnly(before:RulesGuide,after:RulesGuide,amendment:R54LearningAmendment){
 if(!before.apprentissageV1||!after.apprentissageV1||!same({...before,apprentissageV1:undefined},{...after,apprentissageV1:undefined}))throw Error("Only learning amendment may change guide.");
 assertLearningAmendment(before.apprentissageV1,after.apprentissageV1,amendment);
}
export function assertLearningAliasManifest(before:GuideLearning,after:GuideLearning,oldManifest:LearningManifest,newManifest:LearningManifest,oldBytes:Buffer,newBytes:Buffer){
 if(oldManifest.version!==before.version||newManifest.version!==after.version||oldManifest.jsonSha256!==r53Digest(oldBytes)||newManifest.jsonSha256!==r53Digest(newBytes)||
  !same({...oldManifest,version:undefined,jsonSha256:undefined},{...newManifest,version:undefined,jsonSha256:undefined}))throw Error("Learning assets or manifest changed outside version/hash.");
}
export const r54LearningBatch=z.strictObject({
 format:z.literal("r54-private-learning-amendment-v1"),target:r53Target,expectedSnapshotSha:r53Sha,backup:r53BackupEvidence,ownerId:r53Id,
 gameId:r53Id,bggId:z.literal(358661),beforeGuideSha:r53Sha,afterGuideSha:r53Sha,beforeRevision:r53Sha,
 files:z.strictObject({amendment:r53Sha,oldLearning:r53Sha,newLearning:r53Sha,oldManifest:r53Sha,newManifest:r53Sha,sources:r53Sha}),
}).superRefine((b,ctx)=>{if(b.beforeGuideSha===b.afterGuideSha||b.backup.restoredSnapshotSha!==b.expectedSnapshotSha||b.backup.dump.file===b.backup.rulebooks.file)ctx.addIssue({code:"custom",message:"Exact distinct before/after guide and restored backup required."});});
export type R54LearningBatch=z.infer<typeof r54LearningBatch>;
export function assertLearningEnvironment(env:NodeJS.ProcessEnv,target:R54LearningBatch["target"]){
 if(env.MPG_R54_LEARNING_OPERATOR!=="1"||env.MPG_R54_LEARNING_EXACT_DB_HOST!=="postgres"||env.MPG_GRIOTTE_CATALOGUE_AUTHORITY==="1"||env.MPG_R54_QUALIFICATION_OPERATOR!==undefined||env.MPG_R53_PRODUCTION_OPERATOR!==undefined||env.MPG_R51_RECIPE_ONLY!==undefined||env.MPG_R51_OPERATOR_INSTALL!==undefined)throw Error("Separate offline R54 learning operator required.");
 let u:URL;try{u=new URL(env.DATABASE_URL??"");}catch{throw Error("Invalid private DB URL.");}
 if(u.protocol!=="postgresql:"||u.hostname!==target.host||u.port!==String(target.port)||u.pathname!=="/"+target.database||u.username!==target.username||!u.password||u.hash||Array.from(u.searchParams.keys()).some(k=>k!=="schema")||u.searchParams.getAll("schema").length>1||(u.searchParams.has("schema")&&u.searchParams.get("schema")!=="public")||env.MPG_R54_LEARNING_EXPECT_SYSTEM_ID!==target.systemId||env.RULEBOOKS_DIR!==target.storageRealpath)throw Error("Exact R54 learning DB and storage target required.");
}
