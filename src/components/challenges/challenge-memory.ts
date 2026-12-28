// Mémoire locale de l'avancement et des défis déjà fêtés. Un défi ancien
// n'est pas annoncé à la première visite ; seul un passage observé de
// non-atteint à atteint déclenche une célébration, une seule fois.
"use client";

const SEEN_KEY = "mpg-defis-vus";
const CELEBRATED_KEY = "mpg-defis-fetes";

export function recordChallengeProgress(id: string, progress: number, target: number, done: boolean): boolean {
  try {
    const seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}") as Record<string, number>;
    const celebrated = JSON.parse(localStorage.getItem(CELEBRATED_KEY) ?? "[]") as string[];
    const fresh = done && typeof seen[id] === "number" && seen[id] < target && !celebrated.includes(id);
    // Marquer avant d'annoncer : remount, changement d'onglet ou StrictMode
    // ne rejouent ni le toast ni une animation ; stockage indisponible =
    // aucune animation, les valeurs restent toujours visibles.
    if (done && !celebrated.includes(id)) localStorage.setItem(CELEBRATED_KEY, JSON.stringify([...celebrated, id]));
    if (seen[id] !== progress) localStorage.setItem(SEEN_KEY, JSON.stringify({ ...seen, [id]: progress }));
    return fresh;
  } catch {
    return false;
  }
}
