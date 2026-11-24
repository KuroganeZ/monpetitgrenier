// La progression sur le chemin de Griotte, gardée dans le navigateur
// (localStorage, une clé par guide), comme convenu : rien en base, et ça
// marche aussi pour les invités. Navigation privée ou stockage bloqué : la
// progression vaut pour la visite, rien ne casse.
//
// Lue par useSyncExternalStore (pas d'écart d'hydratation : côté serveur,
// rien n'est commencé). Une écriture prévient aussi cet onglet-ci, pas
// seulement les autres (événement « storage »).

"use client";

import { useMemo, useSyncExternalStore } from "react";

export type ChapterProgress = {
  /** Index de la prochaine carte à lire (0 = pas commencé). */
  card: number;
  done: boolean;
  /** Bonnes réponses / questions posées, au dernier passage. */
  right: number;
  asked: number;
};

export type CheminProgress = {
  chapters: Record<string, ChapterProgress>;
  /** Fiches à revoir (« Pas tout à fait » à une question). */
  review: string[];
};

const EMPTY: CheminProgress = { chapters: {}, review: [] };
const LOCAL_EVENT = "mpg-chemin";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(LOCAL_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(LOCAL_EVENT, onChange);
  };
}

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

// Repli en mémoire quand le stockage est indisponible : la progression vaut
// au moins pour la visite.
const memory = new Map<string, string>();

function parse(raw: string | null): CheminProgress {
  if (!raw) return EMPTY;
  try {
    const data = JSON.parse(raw) as Partial<CheminProgress>;
    return {
      chapters: data.chapters && typeof data.chapters === "object" ? data.chapters : {},
      review: Array.isArray(data.review) ? data.review.filter((x) => typeof x === "string") : [],
    };
  } catch {
    return EMPTY;
  }
}

/** La progression du chemin (clé propre au guide). */
export function useCheminProgress(key: string): CheminProgress {
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(key) ?? memory.get(key) ?? null,
    () => null,
  );
  return useMemo(() => parse(raw), [raw]);
}

/** Modifie la progression et prévient les composants qui la lisent. */
export function updateCheminProgress(
  key: string,
  change: (current: CheminProgress) => CheminProgress,
) {
  const next = JSON.stringify(change(parse(readRaw(key) ?? memory.get(key) ?? null)));
  memory.set(key, next);
  try {
    window.localStorage.setItem(key, next);
  } catch {
    // Stockage indisponible : la mémoire de la page prend le relais.
  }
  window.dispatchEvent(new Event(LOCAL_EVENT));
}
