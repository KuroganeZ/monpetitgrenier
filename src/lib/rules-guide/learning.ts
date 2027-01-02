// Logique pure du parcours illustré. Les identifiants de progression
// incluent le chemin d'accès (audience), version du pack et configuration.
import type { GuideLearning, LearningConfiguration, LearningVisual } from "@/lib/validation/guide-learning";

export function learningVisuals(pack: GuideLearning): Map<string, LearningVisual> {
  const all = new Map<string, LearningVisual>();
  for (const config of pack.configurations)
    for (const item of [...config.materiel, ...config.etapes])
      for (const visual of item.visuels ?? []) all.set(visual.assetId, visual);
  return all;
}

export function learningKey(base: string, version: string, configId?: string): string {
  // La sélection et la progression occupent deux espaces distincts, même
  // si une configuration porte l’identifiant parfaitement valide « selection ».
  return `mpg-apprentissage:${base}:${version}:${configId === undefined ? "selection" : `config:${configId}`}`;
}

export function learningAssetHref(base: string, version: string, assetId: string): string {
  return `${base}/visuels/${version}/${assetId}`;
}

export type LearningProgress = {
  checked: string[];
  completed: string[];
  active: string | null;
  started: boolean;
  answers: Record<string, string>;
};
export const EMPTY_LEARNING: LearningProgress = { checked: [], completed: [], active: null, started: false, answers: {} };

export function parseLearningProgress(raw: string | null, config: LearningConfiguration): LearningProgress {
  try {
    const data: unknown = raw ? JSON.parse(raw) : null;
    if (!data || typeof data !== "object") return EMPTY_LEARNING;
    const d = data as Partial<LearningProgress>;
    const materials = new Set(config.materiel.map(m => m.id));
    const steps = new Set(config.etapes.map(e => e.id));
    const list = (value: unknown, allowed: Set<string>) =>
      Array.isArray(value) ? [...new Set(value.filter((x): x is string => typeof x === "string" && allowed.has(x)))] : [];
    const answers: Record<string, string> = {};
    if (d.answers && typeof d.answers === "object") {
      for (const step of config.etapes) {
        const selected = d.answers[step.id];
        if (step.exercice?.choix.some(c => c.id === selected)) answers[step.id] = selected;
      }
    }
    return {
      checked: list(d.checked, materials),
      completed: list(d.completed, steps).filter(id => {
        const step = config.etapes.find(e => e.id === id);
        return !step?.exercice || step.exercice.choix.some(c => c.correct && c.id === answers[id]);
      }),
      active: typeof d.active === "string" && steps.has(d.active) ? d.active : null,
      started: d.started === true,
      answers,
    };
  } catch { return EMPTY_LEARNING; }
}

/** Valider une étape exige une réponse correcte si elle porte un exercice. */
export function finishLearningStep(progress: LearningProgress, config: LearningConfiguration, id: string): LearningProgress {
  const index = config.etapes.findIndex(e => e.id === id);
  const step = config.etapes[index];
  if (!step || (step.exercice && !step.exercice.choix.some(c => c.correct && c.id === progress.answers[id]))) return progress;
  const completed = [...new Set([...progress.completed, id])];
  const next = config.etapes[index + 1] ?? config.etapes.find(e => !completed.includes(e.id));
  return { ...progress, completed, active: next?.id ?? id };
}

/** A single reviewed learning amendment has a version boundary. Preserve progress
 * in unchanged configurations/steps, invalidate only the replaced exercise.
 * Other versions never inherit progress implicitly. Old keys remain for rollback. */
export function reviewedLearningAmendment(version:string,configId?:string){
  if(version!=="andromeda-v1-r54-proposition-pv")return null;
  return {fromVersion:"andromeda-v1-illustre-relue",changedStep:configId&&["unite-1","unite-2","unite-3"].includes(configId)?"unity-launch":null};
}
export function migrateReviewedLearningProgress(raw:string|null,config:LearningConfiguration,version:string):LearningProgress|null{
  const migration=reviewedLearningAmendment(version,config.id);
  if(!migration||!raw)return null;
  const p=parseLearningProgress(raw,config),id=migration.changedStep;
  if(!id)return p;
  if(!config.etapes.some(s=>s.id===id&&s.exercice))return null;
  let had=false;
  try{const before=JSON.parse(raw);had=Array.isArray(before.completed)&&before.completed.includes(id)||typeof before.answers?.[id]==="string";}catch{return null;}
  const answers={...p.answers};delete answers[id];
  return {...p,answers,completed:p.completed.filter(s=>s!==id),active:had?id:p.active};
}
