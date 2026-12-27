// Le parcours illustré s'ajoute au guide de règles sans modifier ses fiches.
// Entrées bornées et déclaratives uniquement : aucune expression ou code
// importé n'est exécuté. Chaque configuration est documentée séparément.
import { z } from "zod";

export const learningIdSchema = z.string().max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const text = z.string().trim().min(1).max(4000);
const short = z.string().trim().min(1).max(400);
const https = z.url().max(2000).refine(raw => {
  const url = new URL(raw);
  return url.protocol === "https:" && !url.username && !url.password;
}, "Lien HTTPS uniquement");
export const learningSourceSchema = z.strictObject({
  titre: short,
  reference: short,
  edition: short.optional(),
  url: https.optional(),
});
const refs = z.array(learningSourceSchema).min(1).max(15);
export const learningVisualSchema = z.strictObject({
  assetId: learningIdSchema,
  alt: short,
  legende: text,
  source: learningSourceSchema,
  type: z.enum(["officiel", "schema"]),
  largeur: z.number().int().min(1).max(8192),
  hauteur: z.number().int().min(1).max(8192),
});
const stateSchema = z.strictObject({ label: short, valeur: short });
const exerciseSchema = z.strictObject({
  type: z.literal("choix"),
  question: text,
  etat: z.array(stateSchema).min(1).max(20).optional(),
  choix: z.array(z.strictObject({
    id: learningIdSchema,
    texte: text,
    correct: z.boolean(),
    retour: text,
    etatApres: z.array(stateSchema).min(1).max(20).optional(),
  })).min(2).max(12),
  succes: text.optional(),
}).superRefine((exercise, ctx) => {
  if (new Set(exercise.choix.map(c => c.id)).size !== exercise.choix.length)
    ctx.addIssue({ code: "custom", path: ["choix"], message: "Identifiants de choix en double" });
  if (exercise.choix.filter(c => c.correct).length !== 1)
    ctx.addIssue({ code: "custom", path: ["choix"], message: "Une seule réponse correcte est nécessaire" });
});
const materialSchema = z.strictObject({
  id: learningIdSchema,
  groupe: short,
  titre: short,
  quantite: text,
  note: text.optional(),
  refs,
  visuels: z.array(learningVisualSchema).max(8).optional(),
});
const lessonSchema = z.strictObject({
  id: learningIdSchema,
  phase: short,
  titre: short,
  objectif: text,
  actions: z.array(text).min(1).max(30),
  conseil: text.optional(),
  refs,
  materiel: z.array(learningIdSchema).max(200).optional(),
  visuels: z.array(learningVisualSchema).max(8).optional(),
  exercice: exerciseSchema.optional(),
});
const configurationSchema = z.strictObject({
  id: learningIdSchema,
  label: short,
  joueurs: z.number().int().min(1).max(20),
  mode: short.optional(),
  modules: z.array(short).max(30).optional(),
  factions: z.array(short).max(20).optional(),
  materielIntro: text.optional(),
  refsMateriel: refs.optional(),
  materiel: z.array(materialSchema).min(1).max(200),
  etapes: z.array(lessonSchema).min(1).max(200),
}).superRefine((config, ctx) => {
  const materialIds = new Set(config.materiel.map(m => m.id));
  if (materialIds.size !== config.materiel.length)
    ctx.addIssue({ code: "custom", path: ["materiel"], message: "Identifiants de matériel en double" });
  if (new Set(config.etapes.map(e => e.id)).size !== config.etapes.length)
    ctx.addIssue({ code: "custom", path: ["etapes"], message: "Identifiants d'étape en double" });
  for (const [index, lesson] of config.etapes.entries()) {
    for (const id of lesson.materiel ?? []) if (!materialIds.has(id))
      ctx.addIssue({ code: "custom", path: ["etapes", index, "materiel"], message: `Matériel inconnu : ${id}` });
  }
});
export const guideLearningSchema = z.strictObject({
  version: learningIdSchema,
  configurations: z.array(configurationSchema).min(1).max(60),
}).superRefine((pack, ctx) => {
  if (new Set(pack.configurations.map(c => c.id)).size !== pack.configurations.length)
    ctx.addIssue({ code: "custom", path: ["configurations"], message: "Identifiants de configuration en double" });
  const dimensions = new Map<string, string>();
  for (const config of pack.configurations) {
    for (const item of [...config.materiel, ...config.etapes]) {
      for (const visual of item.visuels ?? []) {
        const size = `${visual.largeur}x${visual.hauteur}`;
        if (dimensions.has(visual.assetId) && dimensions.get(visual.assetId) !== size)
          ctx.addIssue({ code: "custom", path: ["configurations"], message: `Dimensions contradictoires : ${visual.assetId}` });
        dimensions.set(visual.assetId, size);
      }
    }
  }
  if (dimensions.size > 500) ctx.addIssue({ code: "custom", message: "500 visuels différents maximum" });
});
export type GuideLearning = z.infer<typeof guideLearningSchema>;
export type LearningConfiguration = GuideLearning["configurations"][number];
export type LearningMaterial = LearningConfiguration["materiel"][number];
export type LearningLesson = LearningConfiguration["etapes"][number];
export type LearningExercise = NonNullable<LearningLesson["exercice"]>;
export type LearningVisual = z.infer<typeof learningVisualSchema>;
export type LearningSource = z.infer<typeof learningSourceSchema>;

const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
export const learningManifestSchema = z.object({
  pack: z.literal("apprentissageV1"),
  version: learningIdSchema,
  jeu: short,
  edition: short,
  perimetre: text,
  limites: text,
  jsonSha256: sha256,
  assets: z.array(z.object({
    assetId: learningIdSchema,
    file: short,
    sha256,
    bytes: z.number().int().positive().max(8 * 1024 * 1024),
    largeur: z.number().int().min(1).max(8192),
    hauteur: z.number().int().min(1).max(8192),
  })).max(500),
}).superRefine((manifest, ctx) => {
  if (new Set(manifest.assets.map(a => a.assetId)).size !== manifest.assets.length)
    ctx.addIssue({ code: "custom", path: ["assets"], message: "Identifiants de visuel en double" });
  for (const [i, asset] of manifest.assets.entries()) {
    if (asset.file !== `assets/${asset.assetId}.webp`)
      ctx.addIssue({ code: "custom", path: ["assets", i, "file"], message: "Chemin inattendu" });
  }
});
