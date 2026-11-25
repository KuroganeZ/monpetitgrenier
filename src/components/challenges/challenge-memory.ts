// Ce que le navigateur a déjà vu des défis : l'avancement de chacun à la
// dernière visite, et les défis réussis déjà fêtés. Sert à animer ce qui
// a changé depuis (la barre repart de l'ancienne valeur, la médaille ne
// s'imprime qu'une fois).
//
// Lu une fois au rendu : sur le serveur et à l'hydratation, rien n'est
// connu ; la lecture n'est pas suivie ensuite, pour qu'une animation en
// cours ne s'arrête pas quand on enregistre la nouvelle valeur.

"use client";

import { useSyncExternalStore } from "react";

const SEEN_KEY = "mpg-defis-vus";
const CELEBRATED_KEY = "mpg-defis-fetes";

const noSubscribe = () => () => {};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function localStorageMissing(key: string): boolean {
  try {
    return localStorage.getItem(key) === null;
  } catch {
    return false;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Stockage indisponible : on rejouera l'animation, tant pis.
  }
}

/** L'avancement vu la dernière fois, ou null (jamais vu, ou côté serveur). */
export function useSeenProgress(id: string): number | null {
  return useSyncExternalStore(
    noSubscribe,
    () => {
      const seen = readJson<Record<string, number>>(SEEN_KEY, {});
      return typeof seen[id] === "number" ? seen[id] : null;
    },
    () => null,
  );
}

export function rememberProgress(id: string, progress: number) {
  const seen = readJson<Record<string, number>>(SEEN_KEY, {});
  if (seen[id] === progress) return;
  writeJson(SEEN_KEY, { ...seen, [id]: progress });
}

/**
 * Vrai si ce défi réussi n'a pas encore été fêté ici (jamais côté
 * serveur). À la toute première visite, rien n'est fêté : les défis déjà
 * réussis avant l'arrivée des médailles ne déclenchent pas une avalanche.
 */
export function useNotYetCelebrated(id: string): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => {
      const done = readJson<string[] | null>(CELEBRATED_KEY, null);
      return done !== null && !done.includes(id);
    },
    () => false,
  );
}

export function rememberCelebrated(id: string | null) {
  const done = readJson<string[]>(CELEBRATED_KEY, []);
  if (id === null) {
    // Première visite : la liste existe désormais, même vide.
    if (localStorageMissing(CELEBRATED_KEY)) writeJson(CELEBRATED_KEY, done);
    return;
  }
  if (!done.includes(id)) writeJson(CELEBRATED_KEY, [...done, id]);
}
