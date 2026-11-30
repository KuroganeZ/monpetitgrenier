// Le contexte de partie d'un guide des règles — logique pure.
//
// La barre de contexte (en haut du guide) dit à quoi ressemble la partie :
// combien de joueurs, quel mode de jeu, quels modules (extensions) sont
// sortis de la boîte. Les fiches et les blocs qui ne s'y appliquent pas
// sont ATTÉNUÉS, avec un badge qui dit pourquoi — jamais masqués : un lien
// vers une fiche « hors partie » mène toujours quelque part.
//
// Ce qui s'applique à quoi vient du guide (format v2) :
//   - fiche.joueurs / bloc.joueurs : nombres de joueurs concernés ;
//   - fiche.modes / bloc.modes : modes concernés (parmi jeu.modesDisponibles) ;
//   - le module de la fiche (via sa catégorie) : actif ou non.
// Rien de tout ça sur une fiche (guide v1) : elle s'applique toujours.
//
// Le contexte est gardé dans un cookie propre à chaque guide (son adresse),
// pour que le serveur rende toutes les pages déjà filtrées.

import type { GuideBlock, GuideFiche, RulesGuide } from "@/lib/validation/rules-guide";
import { moduleOfFiche } from "./navigation";

export type GuideContext = {
  /** Nombre de joueurs autour de la table, ou null : non précisé. */
  joueurs: number | null;
  /** Mode de jeu choisi, ou null : non précisé. */
  mode: string | null;
  /** Modules (hors jeu de base) sortis de la boîte, ou null : tous. */
  modules: string[] | null;
};

export const NO_CONTEXT: GuideContext = { joueurs: null, mode: null, modules: null };

/** Nom du cookie (un par guide : son chemin le distingue). */
export const CONTEXT_COOKIE = "mpg-guide-contexte";

/** Ce que la barre de contexte peut proposer pour ce guide. */
export type ContextOptions = {
  joueurs: number[];
  modes: string[];
  /** Les modules hors jeu de base, qu'on peut sortir ou laisser. */
  modules: { id: string; titre: string }[];
};

const MAX_PLAYERS = 20;

/** « 2 à 4 », « 1-5 », « 3 », « 2 à 4 (6 avec l'extension) » → [2, 3, 4]. */
export function parsePlayerRange(text: string | undefined): number[] {
  if (!text) return [];
  const nums = [...text.matchAll(/\d+/g)].map((m) => Number(m[0])).filter((n) => n >= 1 && n <= MAX_PLAYERS);
  if (nums.length === 0) return [];
  const lo = Math.min(...nums);
  const hi = Math.max(...nums);
  return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
}

/** Le module de base de fait : « base », sinon le premier déclaré. */
function baseModuleId(guide: RulesGuide): string {
  return guide.modules.some((m) => m.id === "base") ? "base" : (guide.modules[0]?.id ?? "base");
}

export function contextOptions(guide: RulesGuide): ContextOptions {
  const players = new Set(parsePlayerRange(guide.jeu.joueurs));
  for (const f of guide.fiches) {
    for (const n of f.joueurs ?? []) players.add(n);
    for (const b of [...f.essentiel, ...f.detail]) for (const n of b.joueurs ?? []) players.add(n);
  }
  const base = baseModuleId(guide);
  return {
    joueurs: [...players].sort((a, b) => a - b),
    modes: guide.jeu.modesDisponibles ?? [],
    modules: guide.modules.filter((m) => m.id !== base).map((m) => ({ id: m.id, titre: m.titre })),
  };
}

/**
 * La barre a-t-elle quelque chose à filtrer ? Un nombre de joueurs n'a de
 * sens que si une fiche ou un bloc en dépend ; un mode, si le guide en
 * propose ; un module, s'il y en a hors du jeu de base.
 */
export function hasContextFilters(guide: RulesGuide): boolean {
  const options = contextOptions(guide);
  const byPlayers = guide.fiches.some(
    (f) => f.joueurs || [...f.essentiel, ...f.detail].some((b) => b.joueurs),
  );
  return (byPlayers && options.joueurs.length > 1) || options.modes.length > 0 || options.modules.length > 0;
}

export function isContextActive(ctx: GuideContext): boolean {
  return ctx.joueurs !== null || ctx.mode !== null || ctx.modules !== null;
}

/** Lit le cookie : toute valeur invalide ou étrangère au guide est ignorée. */
export function parseContext(raw: string | undefined, options: ContextOptions): GuideContext {
  if (!raw) return NO_CONTEXT;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return NO_CONTEXT;
  }
  if (!data || typeof data !== "object") return NO_CONTEXT;
  const d = data as Record<string, unknown>;
  const joueurs =
    typeof d.joueurs === "number" && options.joueurs.includes(d.joueurs) ? d.joueurs : null;
  const mode = typeof d.mode === "string" && options.modes.includes(d.mode) ? d.mode : null;
  const known = new Set(options.modules.map((m) => m.id));
  const modules = Array.isArray(d.modules)
    ? d.modules.filter((m): m is string => typeof m === "string" && known.has(m))
    : null;
  return { joueurs, mode, modules };
}

export function serializeContext(ctx: GuideContext): string {
  return JSON.stringify(ctx);
}

/** Les libellés des modes courants ; les autres sont lus tels quels. */
const MODE_LABELS: Record<string, string> = {
  competitif: "Compétitif",
  coop: "Coopératif",
  cooperatif: "Coopératif",
  solo: "Solo",
  campagne: "Campagne",
  equipes: "Par équipes",
};

/** « competitif » → « Compétitif », « mode-libre » → « Mode libre ». */
export function modeLabel(mode: string): string {
  if (MODE_LABELS[mode]) return MODE_LABELS[mode];
  const words = mode.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** « 3 joueurs », « mode solo »… : ce qui empêche un élément de s'appliquer. */
function mismatches(
  target: { joueurs?: number[]; modes?: string[] },
  ctx: GuideContext,
): string[] {
  const out: string[] = [];
  if (ctx.joueurs !== null && target.joueurs && !target.joueurs.includes(ctx.joueurs)) {
    out.push(`à ${ctx.joueurs} joueur${ctx.joueurs > 1 ? "s" : ""}`);
  }
  if (ctx.mode !== null && target.modes && !target.modes.includes(ctx.mode)) {
    out.push(`en mode ${modeLabel(ctx.mode)}`);
  }
  return out;
}

/** Pourquoi une fiche ne s'applique pas à la partie ([] : elle s'applique). */
export function ficheMismatch(guide: RulesGuide, fiche: GuideFiche, ctx: GuideContext): string[] {
  const out = mismatches(fiche, ctx);
  if (ctx.modules !== null) {
    const mod = moduleOfFiche(guide, fiche);
    if (mod && mod.id !== baseModuleId(guide) && !ctx.modules.includes(mod.id)) {
      out.push(`sans le module ${mod.titre}`);
    }
  }
  return out;
}

/** Pourquoi un bloc ne s'applique pas à la partie ([] : il s'applique). */
export function blockMismatch(block: GuideBlock, ctx: GuideContext): string[] {
  return mismatches(block, ctx);
}

/** Le badge d'un élément atténué : « Pas pour cette partie : à 3 joueurs ». */
export function mismatchLabel(reasons: string[]): string {
  return `Ne s'applique pas ${reasons.join(", ")}`;
}

/** Ce que dit la barre quand un filtre est actif : « 3 joueurs · solo ». */
export function contextSummary(ctx: GuideContext, options: ContextOptions): string {
  const parts: string[] = [];
  if (ctx.joueurs !== null) parts.push(`${ctx.joueurs} joueur${ctx.joueurs > 1 ? "s" : ""}`);
  if (ctx.mode !== null) parts.push(modeLabel(ctx.mode));
  if (ctx.modules !== null) {
    const titles = options.modules.filter((m) => ctx.modules!.includes(m.id)).map((m) => m.titre);
    parts.push(titles.length > 0 ? `avec ${titles.join(", ")}` : "jeu de base seul");
  }
  return parts.join(" · ");
}
