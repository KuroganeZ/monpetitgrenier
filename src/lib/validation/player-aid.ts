// Schéma Zod des "Aides de jeu" — source unique de vérité : les types sont
// dérivés du schéma (z.infer), pas de duplication.
//
// Stocké côté DB (V2) dans PlayerAid.content (Json) et validé à la frontière
// via ce schéma. En V1 il valide seulement les mocks.
//
// .passthrough() : on tolère les champs V2 (lexicon, icons, setup, scoring…)
// non encore rendus, pour ne pas les perdre quand on validera du Json stocké.

import { z } from "zod";

// Note : pas de champ `icon` sur les étapes/actions ni d'`aliases` sur les
// icônes — jamais rendus par l'UI et non portés par l'éditeur (les déclarer
// sans les éditer causerait leur perte silencieuse au round-trip d'édition).
const turnStepSchema = z.object({
  title: z.string(),
  summary: z.string(),
  detail: z.string().optional(),
});

const actionCategorySchema = z.enum([
  "principale",
  "bonus",
  "gratuite",
  "reaction",
  "finDeTour",
]);

const gameActionSchema = z.object({
  name: z.string(),
  category: actionCategorySchema,
  effect: z.string(),
  cost: z.string().optional(),
  prereq: z.string().optional(),
  limit: z.string().optional(),
  commonMistake: z.string().optional(),
});

const faqEntrySchema = z.object({ q: z.string(), a: z.string() });

const lexiconEntrySchema = z.object({
  term: z.string(),
  definition: z.string(),
  example: z.string().optional(),
});

const setupStepSchema = z.object({
  title: z.string(),
  detail: z.string().optional(),
  perPlayerCount: z.string().optional(),
});

const iconEntrySchema = z.object({
  glyph: z.string(), // emoji ou symbole court, saisi par l'owner
  label: z.string(),
  meaning: z.string(),
  category: z.string().optional(),
});

const scoringSchema = z.object({
  endConditions: z.array(z.string()).default([]),
  main: z.string(),
  bonuses: z.array(z.string()).optional(),
  tiebreak: z.string().optional(),
});

const explainSchema = z.object({
  win: z.string().optional(),
  turn: z.string().optional(),
  end: z.string().optional(),
  pitfalls: z.string().optional(),
});

export const playerAidSchema = z
  .object({
    pitch: z.string().optional(),
    objective: z.string().optional(),
    explain: explainSchema.optional(),
    turnOrder: z.array(turnStepSchema).default([]),
    actions: z.array(gameActionSchema).default([]),
    faq: z.array(faqEntrySchema).default([]),
    lexicon: z.array(lexiconEntrySchema).default([]),
    icons: z.array(iconEntrySchema).default([]),
    setup: z.array(setupStepSchema).default([]),
    scoring: scoringSchema.optional(),
    tableNotes: z.array(z.string()).optional(),
    // La page du livret où retrouver chaque fiche, par identifiant de fiche.
    pages: z.record(z.string(), z.number().int().min(1).max(2000)).optional(),
  })
  .passthrough();

export type PlayerAid = z.infer<typeof playerAidSchema>;

/** True si le bloc scoring contient au moins une info. Source unique du
 *  prédicat (utilisé par les vues, le mode table et l'éditeur). */
export function hasScoringContent(
  scoring: z.infer<typeof scoringSchema> | undefined,
): boolean {
  if (!scoring) return false;
  return (
    scoring.endConditions.length > 0 ||
    scoring.main.trim() !== "" ||
    (scoring.bonuses?.length ?? 0) > 0 ||
    Boolean(scoring.tiebreak)
  );
}

/** La fiche « Expliquer », dans l'ordre où on raconte le jeu. Le but reprend
 *  `objective`, qui existait avant la fiche. Seuls les temps remplis sortent. */
export function explainSteps(aid: PlayerAid): { label: string; text: string }[] {
  return [
    { label: "Le but", text: aid.objective },
    { label: "Comment on gagne", text: aid.explain?.win },
    { label: "Un tour", text: aid.explain?.turn },
    { label: "La fin", text: aid.explain?.end },
    { label: "Les pièges", text: aid.explain?.pitfalls },
  ].flatMap(({ label, text }) => (text?.trim() ? [{ label, text }] : []));
}

/** True si l'aide n'a aucun contenu affichable (toutes sections vides).
 *  Sert à distinguer « aide absente/vidée » (→ CTA d'ajout) d'une aide réelle. */
export function isPlayerAidEmpty(aid: PlayerAid): boolean {
  return (
    aid.setup.length === 0 &&
    aid.turnOrder.length === 0 &&
    aid.actions.length === 0 &&
    aid.lexicon.length === 0 &&
    aid.icons.length === 0 &&
    aid.faq.length === 0 &&
    explainSteps(aid).length === 0 &&
    !hasScoringContent(aid.scoring)
  );
}
export type TurnStep = z.infer<typeof turnStepSchema>;
export type GameAction = z.infer<typeof gameActionSchema>;
export type ActionCategory = z.infer<typeof actionCategorySchema>;
export type FaqEntry = z.infer<typeof faqEntrySchema>;
export type LexiconEntry = z.infer<typeof lexiconEntrySchema>;
export type IconEntry = z.infer<typeof iconEntrySchema>;
export type SetupStep = z.infer<typeof setupStepSchema>;
export type ScoringBlock = z.infer<typeof scoringSchema>;
