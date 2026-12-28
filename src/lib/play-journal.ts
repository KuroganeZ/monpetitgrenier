// Le journal des parties, rangé par mois : la page Historique l'affiche en
// mur de couvertures. Logique pure, testée dans play-journal.test.ts.

/** « 2026-11 », au fuseau de Paris comme le reste de l'app. */
function monthKey(date: Date): string {
  return new Intl.DateTimeFormat("fr-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
  }).format(date);
}

/** « Novembre 2026 ». */
function monthLabel(date: Date): string {
  const label = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    month: "long",
    year: "numeric",
  }).format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Le jour du mois, au fuseau de Paris : « 12 ». */
export function dayOfMonth(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    day: "numeric",
  }).format(date);
}

/**
 * Les parties par mois, du plus récent au plus ancien. Les parties arrivent
 * déjà triées des plus récentes aux plus anciennes : l'ordre est gardé.
 */
export function groupPlaysByMonth<P extends { playedAt: Date }>(
  plays: P[],
): { key: string; label: string; plays: P[] }[] {
  const months = new Map<string, { key: string; label: string; plays: P[] }>();
  for (const play of plays) {
    const key = monthKey(play.playedAt);
    const month = months.get(key) ?? {
      key,
      label: monthLabel(play.playedAt),
      plays: [],
    };
    month.plays.push(play);
    months.set(key, month);
  }
  return [...months.values()];
}

/** Préserve les chiffres et les signes qui distinguent deux éditions. */
export function journalKey(title: string) {
  return title.trim().replace(/\s+/gu, " ").normalize("NFC").toLocaleLowerCase("fr").replace(/’/g, "'");
}

export function journalStats(plays: { gameId: string; outside: boolean; playedAt: Date }[]) {
  const games = new Set<string>();
  const days = new Set<string>();
  let outside = 0;
  for (const play of plays) {
    games.add(play.gameId);
    days.add(monthKey(play.playedAt) + "-" + dayOfMonth(play.playedAt));
    if (play.outside) outside++;
  }
  return { games: games.size, days: days.size, outside, total: plays.length };
}

export const JOURNAL_FILTERS = [
  ["", "Toutes"], ["hors", "Hors collection"], ["soirees", "Soirées"], ["notes", "Avec souvenir"],
] as const;
export type JournalScope = (typeof JOURNAL_FILTERS)[number][0];

export type JournalPlay = {
  id: string;
  playedAt: Date;
  gameId: string;
  gameName: string;
  outside: boolean;
  attached: boolean;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  night: { id: string; title: string } | null;
  context: "SOLO" | "MAISON" | "SOIREE" | "EXTERIEUR";
  durationSeconds: number | null;
  roundCount: number | null;
  playersCount: number | null;
  memory: string | null;
  scores: { score: number | null; won: boolean; player: { name: string } }[];
};

export const JOURNAL_CONTEXTS: Record<JournalPlay["context"], string> = {
  SOLO: "Solo", MAISON: "À la maison", SOIREE: "Soirée", EXTERIEUR: "Ailleurs",
};

export function journalScope(value: unknown): JournalScope {
  return JOURNAL_FILTERS.find(([id]) => id === value)?.[0] ?? "";
}

function searchKey(value: string) {
  return value.trim().normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("fr");
}

/** Le filtre jeu (URL historique) reste prioritaire sur les catégories.
 * Les recherches portent sur les données du propriétaire, avant pagination. */
export function filterJournal(plays: JournalPlay[], scope: JournalScope, gameId: string, query: string) {
  const tokens = searchKey(query).split(/\s+/gu).filter(Boolean);
  return plays.filter(p => {
    const inScope = gameId ? p.gameId === gameId : scope === "hors" ? p.outside :
      scope === "soirees" ? !!p.night : scope === "notes" ? !!p.memory : true;
    if (!inScope) return false;
    const haystack = searchKey([p.gameName, p.night?.title ?? "", ...p.scores.map(s => s.player.name)].join(" "));
    return tokens.every(token => haystack.includes(token));
  });
}

/** Le sens de victoire du jeu est éditable ; seul le drapeau historique
 * won est une preuve. Ne pas transformer une victoire commune en ex æquo
 * ou une partie sans vainqueur en défaite coopérative a posteriori. */
export function journalResult(scores: JournalPlay["scores"]): string {
  const winners = scores.filter(s => s.won);
  if (!winners.length) return "Partie enregistrée";
  if (winners.length === 1) return winners[0].player.name + " gagne";
  return "Victoire partagée";
}

export function journalPage(plays: JournalPlay[], target?: string, page?: string) {
  const pages = Math.ceil(plays.length / 30);
  const targetIndex = target ? plays.findIndex(p => p.id === target) : -1;
  const current = targetIndex >= 0 ? Math.floor(targetIndex / 30) + 1
    : Math.max(1, Math.min(pages, Math.floor(Number(page)) || 1));
  return { pages, current, target: targetIndex >= 0 ? target : undefined,
    plays: plays.slice((current - 1) * 30, current * 30) };
}
