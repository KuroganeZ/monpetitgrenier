// Synthèse du journal : seules les parties enregistrées et leurs durées
// effectivement renseignées font foi. Les mois calendaires suivent Paris.

export const BILAN_PERIODS = ["6", "3", "year"] as const;
export type BilanPeriod = (typeof BILAN_PERIODS)[number];

export function bilanPeriod(raw: unknown): BilanPeriod {
  return raw === "3" || raw === "year" ? raw : "6";
}

export type BilanPlay = {
  gameId: string;
  playedAt: Date;
  durationSeconds: number | null;
  game: { name: string; imageUrl: string | null; thumbnailUrl: string | null };
};

const monthFormatter = new Intl.DateTimeFormat("fr-CA", {
  timeZone: "Europe/Paris", year: "numeric", month: "2-digit",
});
const monthLabel = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", month: "short" });
const fullLabel = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", month: "long", year: "numeric" });

function monthIndex(date: Date): number {
  const parts = monthFormatter.formatToParts(date);
  return Number(parts.find(p => p.type === "year")!.value) * 12 + Number(parts.find(p => p.type === "month")!.value) - 1;
}

function monthDate(index: number) {
  return new Date(Date.UTC(Math.floor(index / 12), index % 12, 15));
}

export function buildBilan(plays: readonly BilanPlay[], period: BilanPeriod, now: Date) {
  const last = monthIndex(now);
  const year = Math.floor(last / 12);
  const first = period === "year" ? year * 12 : last - Number(period) + 1;
  const monthCounts = new Map<number, number>();
  const top = new Map<string, { id: string; game: BilanPlay["game"]; count: number }>();
  let total = 0;
  let measured = 0;
  let seconds = 0;
  for (const play of plays) {
    const month = monthIndex(play.playedAt);
    if (month < first || month > last || play.playedAt > now) continue;
    total++;
    monthCounts.set(month, (monthCounts.get(month) ?? 0) + 1);
    const row = top.get(play.gameId) ?? { id: play.gameId, game: play.game, count: 0 };
    row.count++;
    top.set(play.gameId, row);
    if (play.durationSeconds !== null && Number.isFinite(play.durationSeconds) && play.durationSeconds >= 0) {
      measured++;
      seconds += play.durationSeconds;
    }
  }
  const months = Array.from({ length: last - first + 1 }, (_, i) => {
    const index = first + i;
    const date = monthDate(index);
    return { key: index, label: monthLabel.format(date), fullLabel: fullLabel.format(date), count: monthCounts.get(index) ?? 0 };
  });
  return {
    total, distinct: top.size, measured, seconds, averageSeconds: measured ? seconds / measured : null,
    months, year,
    top: [...top.values()].sort((a, b) => b.count - a.count || a.game.name.localeCompare(b.game.name, "fr") || a.id.localeCompare(b.id)).slice(0, 5),
  };
}

/** Arrondi à la minute, sans attribuer une durée aux parties sans chrono. */
export function formatBilanTime(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours ? `${hours} h${remainder ? ` ${String(remainder).padStart(2, "0")}` : ""}` : `${minutes} min`;
}
