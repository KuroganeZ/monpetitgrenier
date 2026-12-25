// Sélecteur « Ce soir ? » — filtre + classe la collection selon un contexte
// immédiat (nb de joueurs, temps dispo, humeur, envie), hors de toute soirée.
//
// Fonction pure, sans DB (même philosophie que recommendation.ts). Le
// classement réutilise compareByScore : nouveauté > variété > simple > court.

import { isFavorite } from "@/lib/rating";
import { MAX_PLAYERS } from "@/lib/validation/limits";
import {
  compareByScore,
  type GameEvaluation,
} from "@/lib/recommendation";

export type Mood = "leger" | "moyen" | "expert" | "tous";
export type Envie = "nouveaute" | "sur" | "tous";

export type TonightQuery = {
  /** Nombre de joueurs autour de la table. */
  players: number;
  /** Temps dispo en minutes (null = peu importe). */
  maxMinutes: number | null;
  mood: Mood;
  envie: Envie;
};

export type TonightGame = {
  id: string;
  name: string;
  minPlayers: number;
  maxPlayers: number;
  complexity: number | null;
  durationMin: number | null;
  durationMax: number | null;
  /** Nombres de joueurs jugés idéaux par les votants BGG. */
  bestPlayers?: number[];
  /** Temps d'installation saisi sur la fiche, en minutes. */
  setupMinutes?: number | null;
  /** Temps d'explication saisi sur la fiche, en minutes. */
  explainMinutes?: number | null;
  /** Jamais marqué joué (toutes soirées confondues). */
  neverPlayed: boolean;
  /** Joué dans une des dernières soirées. */
  isRecentlyPlayed: boolean;
  /** Date de la dernière partie (journal Play). null = jamais sorti. */
  lastPlayedAt?: Date | null;
  /** Nombre total de parties. */
  playCount?: number;
  /** Prix d'achat en centimes, si saisi. */
  priceCents?: number | null;
  /** Ma note (1..5). null ou absent = pas encore noté. */
  rating?: number | null;
};

/**
 * Raison affichée sous une suggestion : POURQUOI ce jeu, maintenant.
 *   - decouverte : jamais sorti de sa boîte
 *   - coup-de-coeur : noté 5★ (et depuis combien de temps il dort)
 *   - dormant    : pas revu depuis longtemps (avec le délai)
 *   - amortir    : cher au regard du nombre de parties
 *   - recent     : sorti récemment (signal d'usure, pas un argument)
 *   - valeur-sure: déjà joué, ni récent ni dormant
 */
export type PickReason = {
  kind:
    | "decouverte"
    | "coup-de-coeur"
    | "dormant"
    | "amortir"
    | "recent"
    | "valeur-sure";
  label: string;
};

/** Rang d'un jeu pas encore noté pour « valeur sûre » : entre 2★ et 3★. */
const UNRATED = 5; // 5/10 par défaut pour les jeux non notés (cf. lib/rating.ts)

/** Seuil de dormance : au-delà, on considère que le jeu dort. */
const DORMANT_DAYS = 90;
/** Au-delà de ce coût par partie, le jeu mérite d'être amorti. */
const EXPENSIVE_PER_PLAY_CENTS = 1500; // 15 €

/** Nombre de jours entiers écoulés depuis `date`. */
function daysSince(date: Date, now: Date): number {
  return Math.floor((now.getTime() - date.getTime()) / 86_400_000);
}

/** Délai en mots courts : « 3 mois », « 2 ans », « 12 jours ». */
function humanDelay(days: number): string {
  if (days < 31) return `${days} jour${days > 1 ? "s" : ""}`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} mois`;
  const years = Math.floor(months / 12);
  return `${years} an${years > 1 ? "s" : ""}`;
}

/**
 * Raison principale de proposer ce jeu. Une seule raison, la plus
 * parlante — empiler « jamais sorti + à amortir + pas cher » noierait le
 * signal. Ordre de priorité : découverte > coup de cœur > amortir >
 * dormant > récent.
 *
 * `now` est injecté pour rendre la fonction testable et déterministe.
 */
export function explainPick(g: TonightGame, now: Date = new Date()): PickReason {
  if (g.neverPlayed) {
    if (g.priceCents != null && g.priceCents > 0) {
      return {
        kind: "decouverte",
        label: "Jamais sorti — et déjà payé",
      };
    }
    return { kind: "decouverte", label: "Jamais sorti de sa boîte" };
  }

  // Un 5★ : c'est l'argument qui compte le plus. S'il dort, on le dit
  // dans la même phrase plutôt que d'empiler deux raisons.
  if (isFavorite(g.rating)) {
    const days = g.lastPlayedAt != null ? daysSince(g.lastPlayedAt, now) : null;
    return {
      kind: "coup-de-coeur",
      label:
        days != null && days >= DORMANT_DAYS
          ? `Coup de cœur, pas sorti depuis ${humanDelay(days)}`
          : "Coup de cœur",
    };
  }

  const plays = g.playCount ?? 0;
  // Coût par partie : seulement si on a le prix ET au moins une partie
  // (sinon le cas « jamais joué » ci-dessus s'applique déjà).
  if (g.priceCents != null && plays > 0) {
    const perPlay = Math.round(g.priceCents / plays);
    if (perPlay >= EXPENSIVE_PER_PLAY_CENTS) {
      const euros = (perPlay / 100).toFixed(perPlay % 100 === 0 ? 0 : 2);
      return {
        kind: "amortir",
        label: `À amortir — ${euros.replace(".", ",")} € la partie`,
      };
    }
  }

  // Joué « avant le journal » (sans date ni partie comptée) : sans doute
  // il y a longtemps. Comparaisons strictes : un champ absent (undefined)
  // veut dire « non fourni », pas « aucune partie ».
  if (g.lastPlayedAt === null && g.playCount === 0) {
    return { kind: "dormant", label: "Pas sorti depuis longtemps" };
  }

  if (g.lastPlayedAt != null) {
    const days = daysSince(g.lastPlayedAt, now);
    if (days >= DORMANT_DAYS) {
      return { kind: "dormant", label: `Pas sorti depuis ${humanDelay(days)}` };
    }
  }

  if (g.isRecentlyPlayed) {
    return { kind: "recent", label: "Sorti récemment" };
  }

  return { kind: "valeur-sure", label: "Valeur sûre" };
}

// Bandes de complexité (échelle BGG 1–5). Chevauchement volontaire aux
// bornes : un 2.0 est acceptable en léger comme en moyen. Complexité
// inconnue (null) : on n'exclut jamais faute d'info.
function moodMatch(complexity: number | null, mood: Mood): boolean {
  if (mood === "tous" || complexity == null) return true;
  if (mood === "leger") return complexity <= 2;
  if (mood === "moyen") return complexity >= 2 && complexity <= 3;
  return complexity >= 3;
}

/** Minutes d'explication estimées par point de complexité BGG. */
const EXPLAIN_MINUTES_PER_POINT = 5;

/**
 * Le temps à compter avant de jouer, et d'où il vient. L'explication ne
 * compte que pour un jeu jamais joué. Presque aucune fiche n'a son temps
 * d'explication : sans lui, on l'estime d'après la complexité (léger,
 * 2 → 10 min ; expert, 4 → 20 min), et l'affichage le signale (« ~ »).
 */
function preparation(g: TonightGame): {
  setup: number;
  explain: number;
  estimated: boolean;
} {
  const setup = g.setupMinutes ?? 0;
  if (!g.neverPlayed) return { setup, explain: 0, estimated: false };
  if (g.explainMinutes != null) {
    return { setup, explain: g.explainMinutes, estimated: false };
  }
  if (g.complexity == null) return { setup, explain: 0, estimated: false };
  return {
    setup,
    explain: Math.round(g.complexity) * EXPLAIN_MINUTES_PER_POINT,
    estimated: true,
  };
}

function durationMatch(g: TonightGame, maxMinutes: number | null): boolean {
  if (maxMinutes == null) return true;
  const d = g.durationMax ?? g.durationMin;
  if (d == null) return true; // durée inconnue : on n'exclut pas
  const { setup, explain } = preparation(g);
  return d + setup + explain <= maxMinutes;
}

/**
 * Le temps affiché sous une suggestion : « 45 min + ~10 min d'explication ».
 * null si la durée de partie est inconnue.
 */
export function tonightTimeLabel(g: TonightGame): string | null {
  const play = g.durationMax ?? g.durationMin;
  if (play == null) return null;
  const { setup, explain, estimated } = preparation(g);
  const about = estimated ? "~" : "";
  if (setup > 0 && explain > 0) {
    return `${play} min + ${about}${setup + explain} min de mise en place`;
  }
  if (explain > 0) return `${play} min + ${about}${explain} min d'explication`;
  if (setup > 0) return `${play} min + ${setup} min d'installation`;
  return `${play} min`;
}

/** Le jeu est-il jugé idéal à ce nombre de joueurs ? Ça remonte, sans exclure. */
export function isIdealTonight(g: TonightGame, players: number): boolean {
  return g.bestPlayers?.includes(players) ?? false;
}

/**
 * Tire un indice parmi `count`, sans retomber sur le précédent : « Relancer »
 * doit toujours changer de jeu quand il y en a au moins deux.
 */
export function drawAnother(
  count: number,
  previous: number | null,
  random: () => number = Math.random,
): number {
  if (previous == null || count < 2) return Math.floor(random() * count);
  const next = Math.floor(random() * (count - 1));
  return next >= previous ? next + 1 : next;
}

/**
 * Jeux jouables ce soir, du meilleur au moins bon.
 *
 * 1. Filtres durs : nb de joueurs dans [min,max], durée (installation et
 *    explication comprises) ≤ temps, humeur.
 * 2. Envie = préférence (partition stable), pas un filtre : « valeur sûre »
 *    remonte les jeux déjà joués, « nouveauté » les jamais sortis — sans
 *    jamais vider les résultats.
 * 3. « Valeur sûre » : parmi eux, les mieux notés d'abord — une valeur
 *    sûre, c'est d'abord un jeu qu'on aime. Un jeu pas encore noté se
 *    range entre les 3★ et les 2★ : rien ne dit qu'il est « Bof ».
 * 4. À préférence égale : compareByScore (nouveauté, variété, simple, court).
 */
export function pickTonight<G extends TonightGame>(
  games: G[],
  q: TonightQuery,
): G[] {
  const playable = games.filter(
    (g) =>
      g.minPlayers <= q.players &&
      q.players <= g.maxPlayers &&
      durationMatch(g, q.maxMinutes) &&
      moodMatch(g.complexity, q.mood),
  );

  const preferred = (g: TonightGame) =>
    q.envie === "nouveaute"
      ? g.neverPlayed
      : q.envie === "sur"
        ? !g.neverPlayed
        : true;

  const ideal = (g: TonightGame) => isIdealTonight(g, q.players);

  const toEvaluation = (g: TonightGame): GameEvaluation => ({
    ...g,
    nightGameId: g.id,
    gameId: g.id,
    voteCount: 0,
    compatibility: "fit",
    compatibilityReason: "",
  });

  return playable.sort((a, b) => {
    const pa = preferred(a);
    const pb = preferred(b);
    if (pa !== pb) return pa ? -1 : 1;
    if (ideal(a) !== ideal(b)) return ideal(a) ? -1 : 1;
    if (q.envie === "sur") {
      const diff = (b.rating ?? UNRATED) - (a.rating ?? UNRATED);
      if (diff !== 0) return diff;
    }
    return compareByScore(toEvaluation(a), toEvaluation(b));
  });
}

// ─── « Ce soir ? » dans la ludothèque ──────────────────────────────────────
//
// « Ce soir ? » n'est plus une page : c'est un mode de la ludothèque,
// porté par l'adresse (/?soir=1&joueurs=4&temps=60&humeur=leger&envie=…),
// pour que le bouton Précédent et un lien partagé marchent comme ailleurs.
// Les noms français évitent la confusion avec les filtres de la
// bibliothèque (?players=…), qui ont un autre sens.

export const TONIGHT_TIMES = [
  { value: "30", label: "30 min" },
  { value: "60", label: "1 h" },
  { value: "90", label: "1 h 30" },
  { value: "120", label: "2 h +" },
  // Pas de chaîne vide : un bouton de ChoiceGroup (Base UI) à la valeur
  // "" ne s'affiche jamais comme choisi.
  { value: "tous", label: "Peu importe" },
] as const;

export const TONIGHT_MOODS: { value: Mood; label: string }[] = [
  { value: "leger", label: "Léger" },
  { value: "moyen", label: "Moyen" },
  { value: "expert", label: "Expert" },
  { value: "tous", label: "Peu importe" },
];

export const TONIGHT_ENVIES: { value: Envie; label: string }[] = [
  { value: "nouveaute", label: "Découverte" },
  { value: "sur", label: "Valeur sûre" },
  { value: "tous", label: "Peu importe" },
];

export type TonightParams = {
  /** Le mode est demandé (?soir=1), même sans réponse encore. */
  open: boolean;
  /** La requête complète, quand le nombre de joueurs est connu. */
  query: TonightQuery | null;
};

function firstParam(v: string | string[] | undefined): string {
  return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
}

/** Lit le mode « Ce soir ? » depuis les paramètres de l'adresse. */
export function parseTonightParams(
  sp: Record<string, string | string[] | undefined>,
): TonightParams {
  const open = firstParam(sp.soir) === "1";
  if (!open) return { open: false, query: null };

  const players = Number.parseInt(firstParam(sp.joueurs), 10);
  if (!Number.isFinite(players) || players < 1 || players > MAX_PLAYERS) {
    return { open: true, query: null };
  }
  const minutes = Number.parseInt(firstParam(sp.temps), 10);
  const mood = firstParam(sp.humeur);
  const envie = firstParam(sp.envie);
  return {
    open: true,
    query: {
      players,
      maxMinutes: Number.isFinite(minutes) && minutes > 0 ? minutes : null,
      mood: TONIGHT_MOODS.some((m) => m.value === mood) ? (mood as Mood) : "tous",
      envie: TONIGHT_ENVIES.some((e) => e.value === envie)
        ? (envie as Envie)
        : "tous",
    },
  };
}

/** L'adresse d'une requête « Ce soir ? » (inverse de parseTonightParams). */
export function tonightHref(q: TonightQuery): string {
  const sp = new URLSearchParams({ soir: "1", joueurs: String(q.players) });
  if (q.maxMinutes != null) sp.set("temps", String(q.maxMinutes));
  if (q.mood !== "tous") sp.set("humeur", q.mood);
  if (q.envie !== "tous") sp.set("envie", q.envie);
  return `/?${sp.toString()}`;
}

/** Résumé lisible d'une requête : « 4 joueurs · 1 h · léger ». */
export function tonightSummary(q: TonightQuery): string {
  const parts = [`${q.players} joueur${q.players > 1 ? "s" : ""}`];
  const time = TONIGHT_TIMES.find((t) => t.value === String(q.maxMinutes ?? ""));
  if (q.maxMinutes != null) parts.push(time?.label ?? `${q.maxMinutes} min`);
  if (q.mood !== "tous") {
    parts.push(TONIGHT_MOODS.find((m) => m.value === q.mood)!.label.toLowerCase());
  }
  if (q.envie !== "tous") {
    parts.push(TONIGHT_ENVIES.find((e) => e.value === q.envie)!.label.toLowerCase());
  }
  return parts.join(" · ");
}
