// Les défis : des objectifs de l'année, calculés à la volée.
//
// Pas d'éditeur ni de modèle en base : chaque défi est une règle fixe
// appliquée au journal des parties, aux soirées et aux notes. La page
// /defis les montre tous ; l'accueil, seulement le plus proche d'être
// atteint (closestChallenge).
//
// L'année est l'année civile en cours, à l'heure de Paris : une partie
// du 31 décembre à 23 h compte pour l'année qui se termine.
//
// Les extensions ne comptent pas comme des jeux à sortir (on ne joue pas
// une extension seule), comme partout ailleurs dans l'app.

/** Ce que les défis savent d'un jeu (wishlist exclue). */
export type ChallengeGame = {
  id: string;
  name: string;
  /** Note perso en demi-étoiles (1..10), null si pas notée. */
  rating: number | null;
  /** « J'y ai déjà joué » sans date : n'est plus un jeu jamais joué. */
  playedBefore: boolean;
  /** Entrée au grenier. */
  createdAt: Date;
  /** Jeu de base (pas une extension). */
  isBase: boolean;
  /** Toujours dans la collection (ni vendu ni donné). */
  inCollection: boolean;
  /** Sur l'étagère : pas prêté en ce moment. */
  onShelf: boolean;
};

export type ChallengePlay = { gameId: string; playedAt: Date };

export type ChallengeNight = {
  id: string;
  title: string;
  date: Date;
  /** Sondage de date en cours : `date` n'est pas encore la vraie date. */
  datePending: boolean;
};

export type ChallengeInput = {
  games: ChallengeGame[];
  plays: ChallengePlay[];
  nights: ChallengeNight[];
  now: Date;
};

/** Une chose à faire pour avancer : un jeu à sortir, une soirée à tenir. */
export type ChallengeTodo = {
  id: string;
  label: string;
  href: string;
  /** Précision courte, ex. « 7 / 10 » ou « samedi 22 nov. ». */
  detail?: string;
};

export type ChallengeId =
  | "jamais-joues"
  | "dix-fois-dix"
  | "variete"
  | "soirees"
  | "tout-noter"
  | "nouveautes";

export type Challenge = {
  id: ChallengeId;
  title: string;
  /** L'explication, en une ligne. */
  description: string;
  progress: number;
  target: number;
  done: boolean;
  /**
   * Avancement de 0 à 1, plus fin que progress / target quand le défi
   * le permet (10 × 10 : chaque partie compte). Sert à choisir le défi
   * le plus proche d'être atteint.
   */
  score: number;
  /** Les premières choses à faire, avec un lien. */
  todo: ChallengeTodo[];
  /** Combien d'autres, au-delà de `todo`. */
  todoMore: number;
  /** Quand il ne reste rien à proposer alors que le défi n'est pas fini. */
  todoEmpty?: string;
  /** Le geste qui fait avancer le défi, s'il y en a un. */
  action?: { label: string; href: string };
  /** Le défi porte sur l'année en cours (sinon : sur toute la collection). */
  yearly: boolean;
};

/** Combien de jeux on propose à sortir, par défi. */
export const TODO_COUNT = 3;

export const TARGETS = {
  neverPlayed: 5,
  tenByTen: 10,
  variety: 25,
  nights: 12,
} as const;

const yearFormat = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  year: "numeric",
});
const dayFormat = new Intl.DateTimeFormat("fr-CA", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const nightFormat = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  weekday: "short",
  day: "numeric",
  month: "short",
});

/** L'année d'une date, à l'heure de Paris. */
export function parisYear(date: Date): number {
  return Number(yearFormat.format(date));
}

/** Le jour d'une date, à l'heure de Paris (« 2026-11-15 »). */
function parisDay(date: Date): string {
  return dayFormat.format(date);
}

/** Les mieux notés d'abord, puis par nom. */
function byRating(a: ChallengeGame, b: ChallengeGame): number {
  return (b.rating ?? 0) - (a.rating ?? 0) || a.name.localeCompare(b.name, "fr");
}

function gameTodo(game: ChallengeGame, detail?: string): ChallengeTodo {
  return { id: game.id, label: game.name, href: `/library/${game.id}`, detail };
}

/** Les premiers éléments à faire, et combien il en reste derrière. */
function firstTodos(all: ChallengeTodo[]) {
  return {
    todo: all.slice(0, TODO_COUNT),
    todoMore: Math.max(0, all.length - TODO_COUNT),
  };
}

function ratio(progress: number, target: number): number {
  return target > 0 ? Math.min(1, progress / target) : 0;
}

/**
 * Tous les défis applicables, dans l'ordre de la page. Un défi sans
 * objet (aucun jeu à noter, aucune nouveauté cette année) n'apparaît
 * pas.
 */
export function computeChallenges(input: ChallengeInput): Challenge[] {
  const { games, plays, nights, now } = input;
  const year = parisYear(now);

  // Le jeu de chaque partie, et les parties de l'année par jeu.
  const playedEver = new Set<string>();
  const firstPlay = new Map<string, Date>();
  const yearCount = new Map<string, number>();
  for (const p of plays) {
    playedEver.add(p.gameId);
    const first = firstPlay.get(p.gameId);
    if (!first || p.playedAt < first) firstPlay.set(p.gameId, p.playedAt);
    if (parisYear(p.playedAt) === year) {
      yearCount.set(p.gameId, (yearCount.get(p.gameId) ?? 0) + 1);
    }
  }

  const byId = new Map(games.map((g) => [g.id, g]));
  // Les jeux qu'on peut sortir : de base, dans la collection, sur l'étagère.
  const available = games.filter((g) => g.isBase && g.inCollection && g.onShelf);
  const collection = games.filter((g) => g.isBase && g.inCollection);

  const challenges: Challenge[] = [];

  // 1. Sortir 5 jeux jamais joués : leur toute première partie au journal
  //    a lieu cette année (un jeu vendu depuis compte toujours).
  {
    const target = TARGETS.neverPlayed;
    const progress = games.filter((g) => {
      const first = firstPlay.get(g.id);
      return g.isBase && !g.playedBefore && first && parisYear(first) === year;
    }).length;
    const candidates = available
      .filter((g) => !g.playedBefore && !playedEver.has(g.id))
      .sort(byRating)
      .map((g) => gameTodo(g));
    challenges.push({
      id: "jamais-joues",
      title: `Sortir ${target} jeux jamais joués`,
      description: "Une première partie, cette année, pour des boîtes encore jamais ouvertes.",
      progress,
      target,
      done: progress >= target,
      score: ratio(progress, target),
      ...firstTodos(candidates),
      todoEmpty: "Plus aucun jeu jamais joué sur l'étagère : bravo.",
      yearly: true,
    });
  }

  // 2. Le 10 × 10 : 10 jeux différents, joués 10 fois chacun.
  {
    const per = TARGETS.tenByTen;
    const counts = [...yearCount.entries()]
      .filter(([id]) => byId.get(id)?.isBase ?? true)
      .sort((a, b) => b[1] - a[1]);
    const progress = counts.filter(([, n]) => n >= per).length;
    // Chaque partie compte : les 10 jeux les plus joués, plafonnés à 10.
    const score =
      counts.slice(0, per).reduce((sum, [, n]) => sum + Math.min(n, per), 0) /
      (per * per);
    const candidates = counts
      .filter(([id, n]) => n < per && byId.get(id)?.inCollection)
      .map(([id, n]) => gameTodo(byId.get(id)!, `${n} / ${per}`));
    challenges.push({
      id: "dix-fois-dix",
      title: `Le ${per} × ${per}`,
      description: `${per} jeux différents, joués ${per} fois chacun dans l'année.`,
      progress,
      target: per,
      done: progress >= per,
      score,
      ...firstTodos(candidates),
      todoEmpty: "Chaque jeu sorti cette année en devient un candidat.",
      yearly: true,
    });
  }

  // 3. Jouer à 25 jeux différents.
  {
    const target = TARGETS.variety;
    const progress = [...yearCount.keys()].filter(
      (id) => byId.get(id)?.isBase ?? true,
    ).length;
    const candidates = available
      .filter((g) => !yearCount.has(g.id))
      .sort(byRating)
      .map((g) => gameTodo(g));
    challenges.push({
      id: "variete",
      title: `Jouer à ${target} jeux différents`,
      description: "Faire tourner l'étagère : chaque jeu sorti cette année compte une fois.",
      progress,
      target,
      done: progress >= target,
      score: ratio(progress, target),
      ...firstTodos(candidates),
      todoEmpty: "Tous les jeux de l'étagère sont déjà sortis cette année.",
      yearly: true,
    });
  }

  // 4. Organiser 12 soirées : celles de l'année, déjà passées, à la date
  //    décidée. Les suivantes de l'année sont « à faire ».
  {
    const target = TARGETS.nights;
    const ofYear = nights.filter((n) => parisYear(n.date) === year);
    const progress = ofYear.filter((n) => !n.datePending && n.date <= now).length;
    const upcoming = ofYear
      .filter((n) => n.datePending || n.date > now)
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .map((n) => ({
        id: n.id,
        label: n.title,
        href: `/nights/${n.id}`,
        detail: n.datePending ? "date à choisir" : nightFormat.format(n.date),
      }));
    challenges.push({
      id: "soirees",
      title: `Organiser ${target} soirées`,
      description: "Une soirée jeux par mois, en moyenne.",
      progress,
      target,
      done: progress >= target,
      score: ratio(progress, target),
      ...firstTodos(upcoming),
      todoEmpty: "Aucune soirée prévue d'ici la fin de l'année.",
      action: { label: "Organiser une soirée", href: "/nights/new" },
      yearly: true,
    });
  }

  // 5. Noter tous ses jeux : toute la collection, pas seulement l'année.
  //    La séance de tri (/tri) les fait défiler un par un.
  if (collection.length > 0) {
    const target = collection.length;
    const progress = collection.filter((g) => g.rating != null).length;
    challenges.push({
      id: "tout-noter",
      title: "Noter tous mes jeux",
      description: "Une note sur chaque jeu de la collection, pour mieux choisir le soir.",
      progress,
      target,
      done: progress >= target,
      score: ratio(progress, target),
      todo: [],
      todoMore: 0,
      action:
        progress < target ? { label: "Noter mes jeux", href: "/tri" } : undefined,
      yearly: false,
    });
  }

  // 6. Les nouveautés : une partie de chaque jeu entré au grenier cette
  //    année. Il n'y a pas de date d'achat ; la date d'entrée au grenier
  //    la remplace. Le tout premier jour du grenier (l'import de la
  //    collection) n'est pas fait d'achats : il est écarté.
  {
    const firstDay = games.reduce<string | null>((min, g) => {
      const day = parisDay(g.createdAt);
      return min == null || day < min ? day : min;
    }, null);
    const fresh = collection.filter(
      (g) => parisYear(g.createdAt) === year && parisDay(g.createdAt) !== firstDay,
    );
    if (fresh.length > 0) {
      const progress = fresh.filter((g) => playedEver.has(g.id)).length;
      const candidates = fresh
        .filter((g) => !playedEver.has(g.id))
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .map((g) => gameTodo(g));
      challenges.push({
        id: "nouveautes",
        title: "Jouer à toutes mes nouveautés",
        description: "Au moins une partie de chaque jeu entré au grenier cette année.",
        progress,
        target: fresh.length,
        done: progress >= fresh.length,
        score: ratio(progress, fresh.length),
        ...firstTodos(candidates),
        yearly: true,
      });
    }
  }

  return challenges;
}

/**
 * Le défi le plus proche d'être atteint, parmi ceux qui ne le sont pas
 * encore : le meilleur avancement, puis le moins de chemin restant.
 * null si tout est atteint.
 */
export function closestChallenge(challenges: Challenge[]): Challenge | null {
  const open = challenges.filter((c) => !c.done);
  if (open.length === 0) return null;
  return open.reduce((best, c) =>
    c.score > best.score ||
    (c.score === best.score && c.target - c.progress < best.target - best.progress)
      ? c
      : best,
  );
}
