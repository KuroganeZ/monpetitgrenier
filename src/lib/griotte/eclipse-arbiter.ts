// Port natif H13, vertical slice E1. Le joueur atteste les faits observables.
// Aucun résultat libre, aucune résolution automatique, aucune mutation de Play.
import { z } from "zod";

export const RULE_VERSION = "eclipse-second-dawn-vf-e1-h13";
export const ECLIPSE_BGG = 246900;
export const SOURCE = {
  edition: "Eclipse : Second Dawn for the Galaxy — livret VF",
  pages: "18–19",
  sections: "Identifier les combats / Tour de combat / Attaquer / Toucher / Retraite",
  sha256: "09a2ffd3847937d1b6ac7f3dcf507d8a06a9f6e15e1f3f3c822fbc48077c887a",
} as const;

// Contexte E1 : duel entre deux joueurs, tir actuel légal, cible adverse active,
// dé non résolu. Hors de ce sous-ensemble, le moteur s'abstient.
export const QUESTIONS = [
  { title: "Situation du combat", help: "Confirme qu'il s'agit de deux joueurs, que le groupe peut tirer maintenant, que le dé a été attribué à un vaisseau adverse encore présent et que ce dé n'a pas déjà été résolu." },
  { title: "Résultat du dé", help: "Lis la face réellement obtenue, avant toute modification. La face blanche rate, l'explosion touche." },
  { title: "Bonus de l’attaquant", help: "Additionne les bonus d'ordinateur du groupe qui tire. N'utilise pas ses boucliers." },
  { title: "Bonus du défenseur", help: "Additionne les boucliers du vaisseau effectivement ciblé, pas ceux d'un autre vaisseau." },
] as const;
const unknown = z.literal("unknown");
const context = z.enum(["yes","no","unknown"]);
const face = z.union([z.number().int().min(1).max(6), unknown]);
const bonus = z.union([z.number().int().min(0).max(100), unknown]);
const values = [context, face, bonus, bonus] as const;
const eventSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("answer"), step: z.number().int().min(0).max(3), value: z.union([z.string().max(7), z.number().int().min(0).max(100)]) }),
  z.strictObject({ type: z.literal("rewind"), step: z.number().int().min(0).max(3) }),
  z.strictObject({ type: z.literal("confirm") }),
  z.strictObject({ type: z.literal("resolve") }),
]);
export type Event = z.infer<typeof eventSchema>;
export const commandSchema = z.strictObject({ id: z.uuid(), revision: z.number().int().min(0).max(150), event: eventSchema });
export const startSchema = z.strictObject({ id: z.uuid(), gameId: z.string().min(1).max(100), edition: z.literal("second-dawn-vf") });
export const caseIdSchema = z.uuid();
export type Fact = string | number;
export type State = { facts: Fact[]; phase: "draft" | "confirmed" | "resolved" };
export function initial(): State { return { facts: [], phase: "draft" }; }
export function requiredSteps(facts: Fact[]): number {
  if (facts[0] !== "yes") return 1;
  if (facts[1] === 1 || facts[1] === 6 || facts[1] === "unknown") return 2;
  return 4;
}
export function ready(state: State) { return state.facts.length === requiredSteps(state.facts); }

export function transition(state: State, raw: unknown): State | null {
  const parsed = eventSchema.safeParse(raw);
  if (!parsed.success || state.phase === "resolved") return null;
  const e = parsed.data;
  if (e.type === "rewind")
    return e.step < state.facts.length ? { facts: state.facts.slice(0, e.step), phase: "draft" } : null;
  if (e.type === "answer") {
    if (state.phase !== "draft" || e.step !== state.facts.length || ready(state) || !values[e.step].safeParse(e.value).success) return null;
    return { facts: [...state.facts, e.value], phase: "draft" };
  }
  if (e.type === "confirm") return state.phase === "draft" && ready(state) ? { ...state, phase: "confirmed" } : null;
  if (e.type === "resolve") return verdict(state).status === "verdict" ? { ...state, phase: "resolved" } : null;
  return null;
}
export function replay(revision: number, events: { revision: number; payload: unknown }[]): State | null {
  if (revision !== events.length || revision > 150) return null;
  let state = initial();
  for (let i=0; i<events.length; i++) {
    if (events[i].revision !== i+1) return null;
    const next = transition(state, events[i].payload);
    if (!next) return null;
    state = next;
  }
  return state;
}
type Proof = { status: "verdict"; code: "hit" | "miss"; message: string; calculation: string; source: typeof SOURCE };
export type Result = Proof | { status: "not-ready" | "clarify" | "closed"; message: string };
export function verdict(state: State): Result {
  if (state.phase === "resolved") return { status:"closed", message:"Ce dé est résolu. Aucun verdict actif ne peut être réutilisé." };
  if (state.phase !== "confirmed" || !ready(state)) return { status:"not-ready", message:"Confirme les observations avant d’obtenir une réponse." };
  const [scope, die, computer, shield] = state.facts;
  if (scope !== "yes" || die === "unknown" || (die !== 1 && die !== 6 && (typeof computer !== "number" || typeof shield !== "number")))
    return { status:"clarify", message:"La situation n’est pas suffisamment établie ou sort du duel couvert. Consulte le livret avant de poursuivre." };
  if (typeof die !== "number") return {status:"clarify",message:"Face du dé non établie."};
  const total = die === 1 || die === 6 ? die : die + Number(computer) - Number(shield);
  const hit = die === 6 || (die !== 1 && total >= 6);
  return { status:"verdict", code:hit?"hit":"miss", message:hit?"Ce dé touche la cible.":"Ce dé rate la cible.",
    calculation:die===1?"Face blanche : échec automatique.":die===6?"Explosion : réussite automatique.":`${die} + ${computer} − ${shield} = ${total} ; seuil 6.`, source:SOURCE };
}
export type CaseView = { id: string; gameId: string; revision: number; state: State; result: Result };
