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
