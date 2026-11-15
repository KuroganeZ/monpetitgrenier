// La rétrospective de l'année — logique pure.
//
// La page /retro/[annee] et ses images (une par carte, au format story)
// racontent la même chose : ce module décide QUOI raconter, carte par
// carte, à partir des chiffres de l'année (server/retro.ts). La page et
// la route image ne font que dessiner les cartes qu'il renvoie.
//
// Une carte sans donnée n'est pas renvoyée : mieux vaut cinq cartes
// pleines que six dont une vide. Une année sans rien → liste vide, et la
// page le dit.

/** Les cartes, dans l'ordre où on les fait défiler. */
export const RETRO_CARD_IDS = [
  "chiffres",
  "jeux",
  "gagnant",
  "soiree",
  "decouverte",
  "fidele",
] as const;
export type RetroCardId = (typeof RETRO_CARD_IDS)[number];

export function isRetroCardId(raw: string): raw is RetroCardId {
  return (RETRO_CARD_IDS as readonly string[]).includes(raw);
}

/** Première année qu'on accepte dans l'adresse. */
const FIRST_YEAR = 2000;

export type RetroData = {
  year: number;
  /** Parties au journal dans l'année (soirées et maison). */
  playCount: number;
  /** Soirées qui ont eu lieu dans l'année. */
  nightCount: number;
  /** Jeux différents sortis au moins une fois. */
  distinctGames: number;
  /** Jeux entrés dans la collection (hors wishlist et extensions). */
  newGames: number;
  /** Les jeux les plus joués, du premier au dernier. */
  topGames: { name: string; cover: string | null; playCount: number }[];
  /** Les plus grands gagnants (cf. rankPlayerWinners). */
  winners: { name: string; winCount: number; totalPlays: number }[];
  /** Les soirées de l'année, avec leurs présents (cf. pickBusiestNight). */
  busiestNight: RetroNight | null;
  /** Le jeu découvert dans l'année (cf. pickDiscovery). */
  discovery: RetroDiscovery | null;
  /** Les invités les plus présents (nombre de soirées). */
  faithful: { name: string; nightCount: number }[];
};

export type RetroNight = {
  title: string;
  date: Date;
  /** Les présents (réponse oui), sans doublon de prénom. */
  people: string[];
  /** Jeux joués ce soir-là. */
  gamesPlayed: number;
};

export type RetroDiscovery = {
  name: string;
  cover: string | null;
  /** Toute première partie au journal, toutes années confondues. */
  firstPlayedAt: Date;
  /** Parties dans l'année. */
  playCount: number;
};

/** Couleurs d'une carte : la même palette sur la page et sur l'image. */
export type RetroTheme = "creme" | "ardoise" | "moutarde" | "vermillon";

export type RetroCard = {
  id: RetroCardId;
  theme: RetroTheme;
  /** Le petit titre au-dessus : « Le jeu de l'année ». */
  kicker: string;
  /** Le grand titre : un nom de jeu, un prénom, l'année. */
  title: string;
  /** La phrase sous le titre : « 12 parties ». */
  sentence: string;
  /** Couverture du jeu, pour les cartes de jeu. */
  cover?: string | null;
  /** Prénoms dont on montre les dés. */
  people?: string[];
  /** Les grands chiffres de la carte « chiffres ». */
  stats?: { value: string; label: string }[];
  /** Les suivants : « 2. Azul — 8 parties ». */
  podium?: { rank: number; name: string; detail: string }[];
  /** Toute la carte en une phrase : texte du partage, alt de l'image. */
  summary: string;
};

// ── Petits outils ────────────────────────────────────────────────────

/** « 1 partie », « 12 parties », « 2 jeux ». */
export function countLabel(n: number, singular: string, plural = `${singular}s`): string {
  return `${n} ${n > 1 ? plural : singular}`;
}

/** « 14 mars », dans le fuseau de l'app (mono-fuseau français). */
function dayMonth(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Paris",
  }).format(date);
}

/** Bornes de l'année civile, dans le fuseau du serveur (cf. leaderboard). */
export function yearBounds(year: number): { start: Date; end: Date } {
  return { start: new Date(year, 0, 1), end: new Date(year + 1, 0, 1) };
}

// ── L'année montrée ──────────────────────────────────────────────────

/**
 * L'année qu'on raconte par défaut : l'année en cours, sauf en janvier,
 * où c'est celle qui vient de finir.
 */
export function defaultRetroYear(now: Date): number {
  return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
}

/** Décembre et janvier : la saison où l'accueil propose la rétro. */
export function isRetroSeason(now: Date): boolean {
  return now.getMonth() === 11 || now.getMonth() === 0;
}

/** L'année lue dans l'adresse, ou null (pas une année, ou à venir). */
export function parseRetroYear(raw: string, now: Date): number | null {
  if (!/^\d{4}$/.test(raw)) return null;
  const year = Number(raw);
  if (year < FIRST_YEAR || year > now.getFullYear()) return null;
  return year;
}

// ── Choix des données ────────────────────────────────────────────────

/**
 * La soirée la plus fréquentée : le plus de présents, puis le plus de
 * jeux joués, puis la plus ancienne. Null s'il n'y a pas au moins deux
 * présents : une soirée à un n'est pas « fréquentée ».
 */
export function pickBusiestNight(nights: readonly RetroNight[]): RetroNight | null {
  const best = [...nights].sort(
    (a, b) =>
      b.people.length - a.people.length ||
      b.gamesPlayed - a.gamesPlayed ||
      a.date.getTime() - b.date.getTime(),
  )[0];
  return best && best.people.length >= 2 ? best : null;
}

/**
 * La découverte de l'année : parmi les jeux dont la toute première partie
 * tombe dans l'année (et qu'on ne connaissait pas déjà, « j'y ai déjà
 * joué »), celui qu'on a le plus rejoué. À égalité, le premier découvert.
 */
export function pickDiscovery(
  games: readonly (RetroDiscovery & { playedBefore: boolean })[],
  year: number,
): RetroDiscovery | null {
  const { start, end } = yearBounds(year);
  const found = games
    .filter((g) => !g.playedBefore && g.firstPlayedAt >= start && g.firstPlayedAt < end)
    .sort(
      (a, b) =>
        b.playCount - a.playCount || a.firstPlayedAt.getTime() - b.firstPlayedAt.getTime(),
    )[0];
  if (!found) return null;
  return {
    name: found.name,
    cover: found.cover,
    firstPlayedAt: found.firstPlayedAt,
    playCount: found.playCount,
  };
}

/** Prénoms uniques (casse et espaces ignorés), dans l'ordre. */
export function uniqueNames(names: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const name = raw.trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

// ── Les cartes ───────────────────────────────────────────────────────

/** Les cartes de l'année, sans celles qui n'ont rien à dire. */
export function buildRetroCards(d: RetroData): RetroCard[] {
  const cards: RetroCard[] = [];
  const y = d.year;

  if (d.playCount > 0 || d.nightCount > 0) {
    const stats = [
      { n: d.playCount, label: d.playCount > 1 ? "parties" : "partie" },
      { n: d.nightCount, label: d.nightCount > 1 ? "soirées" : "soirée" },
      { n: d.distinctGames, label: d.distinctGames > 1 ? "jeux différents" : "jeu sorti" },
      { n: d.newGames, label: d.newGames > 1 ? "nouveaux jeux" : "nouveau jeu" },
    ]
      .filter((s) => s.n > 0)
      .map((s) => ({ value: String(s.n), label: s.label }));
    cards.push({
      id: "chiffres",
      theme: "ardoise",
      kicker: "Ta rétro",
      title: String(y),
      sentence: "Une année au grenier, en chiffres",
      stats,
      summary: `${y} au grenier : ${stats.map((s) => `${s.value} ${s.label}`).join(", ")}.`,
    });
  }

  const [topGame, ...nextGames] = d.topGames;
  if (topGame) {
    const sentence = countLabel(topGame.playCount, "partie");
    cards.push({
      id: "jeux",
      theme: "creme",
      kicker: "Le jeu de l'année",
      title: topGame.name,
      sentence,
      cover: topGame.cover,
      podium: nextGames.slice(0, 2).map((g, i) => ({
        rank: i + 2,
        name: g.name,
        detail: countLabel(g.playCount, "partie"),
      })),
      summary: `Le jeu de l'année ${y} : ${topGame.name}, ${sentence}.`,
    });
  }

  const [topWinner, ...nextWinners] = d.winners;
  if (topWinner) {
    const sentence = `${countLabel(topWinner.winCount, "victoire")} en ${countLabel(topWinner.totalPlays, "partie")}`;
    cards.push({
      id: "gagnant",
      theme: "moutarde",
      kicker: "Le plus de victoires",
      title: topWinner.name,
      sentence,
      people: [topWinner.name],
      podium: nextWinners.slice(0, 2).map((w, i) => ({
        rank: i + 2,
        name: w.name,
        detail: countLabel(w.winCount, "victoire"),
      })),
      summary: `Le plus de victoires en ${y} : ${topWinner.name}, ${sentence}.`,
    });
  }

  if (d.busiestNight) {
    const n = d.busiestNight;
    const parts = [countLabel(n.people.length, "présent")];
    if (n.gamesPlayed > 0) parts.push(countLabel(n.gamesPlayed, "jeu", "jeux"));
    parts.push(dayMonth(n.date));
    const sentence = parts.join(" · ");
    cards.push({
      id: "soiree",
      theme: "vermillon",
      kicker: "La soirée la plus fréquentée",
      title: n.title,
      sentence,
      people: n.people,
      summary: `La soirée la plus fréquentée de ${y} : « ${n.title} », ${sentence}.`,
    });
  }

  if (d.discovery) {
    const g = d.discovery;
    const sentence = `${countLabel(g.playCount, "partie")} depuis le ${dayMonth(g.firstPlayedAt)}`;
    cards.push({
      id: "decouverte",
      theme: "creme",
      kicker: "La découverte de l'année",
      title: g.name,
      sentence,
      cover: g.cover,
      summary: `La découverte de ${y} : ${g.name}, ${sentence}.`,
    });
  }

  const [topGuest, ...nextGuests] = d.faithful;
  if (topGuest && topGuest.nightCount >= 2) {
    const sentence =
      d.nightCount > 0
        ? `${topGuest.nightCount} soirées sur ${d.nightCount}`
        : countLabel(topGuest.nightCount, "soirée");
    cards.push({
      id: "fidele",
      theme: "ardoise",
      kicker: "Le pilier des soirées",
      title: topGuest.name,
      sentence,
      people: [topGuest.name],
      podium: nextGuests
        .filter((g) => g.nightCount >= 2)
        .slice(0, 2)
        .map((g, i) => ({ rank: i + 2, name: g.name, detail: countLabel(g.nightCount, "soirée") })),
      summary: `Le pilier des soirées ${y} : ${topGuest.name}, ${sentence}.`,
    });
  }

  return cards;
}
