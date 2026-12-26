// « Le curateur » — observations calculées sur la collection et le journal.
//
// Fonctions pures, sans DB : l'appelant fournit ce qu'il a déjà chargé.
// Zéro IA, que des règles explicites — on doit pouvoir expliquer chaque
// phrase affichée par une ligne de code.
//
// Règles de ton (elles comptent autant que le calcul) :
//   - Jamais culpabilisant. « 5 jeux attendent leur tour », pas « tu
//     gâches ton argent ».
//   - Une observation ne s'affiche que si elle repose sur assez de
//     données. Mieux vaut ne rien dire que dire une banalité.
//   - Pas de doublon avec ce que l'app montre déjà ailleurs (les
//     extensions orphelines sont traitées par lib/extensions.ts).

import { formatRating } from "./rating";

export type InsightGame = {
  id: string;
  name: string;
  /** Prix d'achat en centimes, si saisi. */
  priceCents: number | null;
  /** Noms des tags du jeu. */
  typeNames: string[];
  playCount: number;
  /** Déjà joué avant le journal (sans date, sans partie comptée). */
  playedBefore?: boolean;
  /** Date de la dernière partie du journal, si le jeu est sorti. */
  lastPlayedAt?: Date | null;
  /** Date d'entrée dans la collection. */
  addedAt?: Date;
  /** Note perso sur 10 (1..10), null si non noté. */
  rating?: number | null;
};

export type Insight = {
  /** Identifiant stable de la règle (sert de clé de rendu et de test). */
  id:
    | "argent-dormant"
    | "meilleur-investissement"
    | "rythme"
    | "style-delaisse"
    | "collection-dormante"
    | "collection-exploree";
  /** Ton de l'observation : positif, neutre, ou invitation à agir. */
  tone: "positif" | "neutre" | "action";
  title: string;
  detail: string;
  /** Jeu concerné, quand l'observation en désigne un. */
  gameId?: string;
};

/** Seuil minimal de jeux pour qu'une statistique de collection ait du sens. */
const MIN_COLLECTION = 5;

function formatEuros(cents: number): string {
  const euros = cents / 100;
  const rounded = euros % 1 === 0 ? euros.toFixed(0) : euros.toFixed(2);
  return `${rounded.replace(".", ",")} €`;
}

/**
 * Observations sur la collection, de la plus actionnable à la plus
 * anecdotique. Retourne un tableau vide quand la collection est trop
 * petite pour dire quoi que ce soit d'utile.
 *
 * `now` est injecté pour rester déterministe et testable.
 */
export function computeInsights(
  games: InsightGame[],
  /** Dates de TOUTES les parties du journal (pas seulement la dernière
   *  de chaque jeu) : le rythme doit compter des parties, pas des jeux. */
  playDates: Date[],
  now: Date = new Date(),
): Insight[] {
  if (games.length < MIN_COLLECTION) return [];

  const out: Insight[] = [];
  const neverPlayed = games.filter((g) => g.playCount === 0 && !g.playedBefore);
  const played = games.filter((g) => g.playCount > 0 || g.playedBefore);

  // ── Argent immobilisé dans des jeux jamais sortis ────────────────────
  // Seulement si des prix sont saisis : sinon la somme vaudrait 0 et
  // laisserait croire que la collection n'a rien coûté.
  const priced = neverPlayed.filter(
    (g) => g.priceCents != null && g.priceCents > 0,
  );
  const dormantCents = priced.reduce((sum, g) => sum + (g.priceCents ?? 0), 0);
  if (dormantCents > 0) {
    // Le détail doit décrire CE QUI COMPOSE la somme. Annoncer « 60 € »
    // à côté de « 5 jeux jamais sortis » laisserait croire que les 60 €
    // couvrent les 5, alors que seuls ceux dont le prix est saisi
    // comptent.
    const n = priced.length;
    const detail =
      n === neverPlayed.length
        ? `${n} jeu${n > 1 ? "x" : ""} jamais sorti${n > 1 ? "s" : ""} de sa boîte.`
        : `Sur ${neverPlayed.length} jeux jamais sortis, ${n} ${n > 1 ? "ont" : "a"} un prix renseigné.`;
    out.push({
      id: "argent-dormant",
      tone: "action",
      title: `${formatEuros(dormantCents)} attendent leur première partie`,
      detail,
    });
  }

  // ── Le meilleur rapport qualité/prix ─────────────────────────────────
  // Le jeu au coût par partie le plus bas, parmi ceux qui ont un prix ET
  // au moins 2 parties (à 1 partie, le « coût par partie » n'est que le
  // prix, ce n'est pas encore un rapport).
  const withCost = played
    .filter((g) => g.priceCents != null && g.priceCents > 0 && g.playCount >= 2)
    .map((g) => ({ g, perPlay: g.priceCents! / g.playCount }));
  if (withCost.length > 0) {
    const best = withCost.reduce((a, b) => (b.perPlay < a.perPlay ? b : a));
    out.push({
      id: "meilleur-investissement",
      tone: "positif",
      title: `${best.g.name} est ton meilleur investissement`,
      detail: `${formatEuros(Math.round(best.perPlay))} la partie, sur ${best.g.playCount} parties.`,
      gameId: best.g.id,
    });
  }

  // ── Rythme : 30 derniers jours vs les 30 précédents ──────────────────
  const day = 86_400_000;
  const recent = countPlaysBetween(
    playDates,
    now.getTime() - 30 * day,
    now.getTime(),
  );
  const previous = countPlaysBetween(
    playDates,
    now.getTime() - 60 * day,
    now.getTime() - 30 * day,
  );
  // On ne commente le rythme que s'il s'est vraiment passé quelque chose
  // sur la période : sinon « 0 partie ce mois-ci » est du bruit.
  if (recent + previous > 0) {
    if (recent > previous) {
      out.push({
        id: "rythme",
        tone: "positif",
        title: "Tu joues plus qu'avant",
        detail: `${recent} partie${recent > 1 ? "s" : ""} ces 30 derniers jours, contre ${previous} sur les 30 précédents.`,
      });
    } else if (recent < previous) {
      out.push({
        id: "rythme",
        tone: "neutre",
        title: "Le rythme a ralenti",
        detail: `${recent} partie${recent > 1 ? "s" : ""} ces 30 derniers jours, contre ${previous} sur les 30 précédents.`,
      });
    }
  }

  // ── Un style de jeu qui dort ─────────────────────────────────────────
  // Le tag ayant le plus de jeux jamais sortis, à partir de 3 jeux : en
  // dessous, c'est une coïncidence, pas une tendance.
  const dormantByTag = new Map<string, number>();
  for (const g of neverPlayed) {
    for (const t of g.typeNames) {
      dormantByTag.set(t, (dormantByTag.get(t) ?? 0) + 1);
    }
  }
  const topDormantTag = [...dormantByTag.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr"),
  )[0];
  if (topDormantTag && topDormantTag[1] >= 3) {
    out.push({
      id: "style-delaisse",
      tone: "action",
      title: `Tes jeux « ${topDormantTag[0]} » attendent`,
      detail: `${topDormantTag[1]} d'entre eux n'ont jamais été joués.`,
    });
  }

  // ── Part de la collection qui n'est pas sortie depuis un an ──────────
  // Parmi les jeux qu'on a depuis au moins un an : ceux qu'on vient
  // d'acheter n'ont pas eu le temps de dormir.
  const yearAgo = now.getTime() - YEAR_MS;
  const longOwned = games.filter((g) => g.addedAt && g.addedAt.getTime() <= yearAgo);
  if (longOwned.length >= MIN_COLLECTION) {
    const asleep = longOwned.filter((g) => isAsleep(g, yearAgo));
    const share = Math.round((asleep.length / longOwned.length) * 100);
    if (share >= 25) {
      out.push({
        id: "collection-dormante",
        tone: "action",
        title: `${share} % de tes jeux ne sont pas sortis depuis un an`,
        detail: `${asleep.length} jeu${asleep.length > 1 ? "x" : ""} sur les ${longOwned.length} que tu as depuis plus d'un an. Voir plus bas ceux qui pourraient partir.`,
      });
    }
  }

  // ── Part de la collection réellement explorée ────────────────────────
  const ratio = Math.round((played.length / games.length) * 100);
  out.push({
    id: "collection-exploree",
    tone: ratio >= 75 ? "positif" : "neutre",
    title: `${ratio} % de ta collection a servi`,
    detail: `${played.length} jeu${played.length > 1 ? "x" : ""} sur ${games.length} ${played.length > 1 ? "sont sortis" : "est sorti"} au moins une fois.`,
  });

  return out;
}

/** Parties jouées dans l'intervalle [from, to) — bornes en millisecondes. */
function countPlaysBetween(
  playDates: Date[],
  from: number,
  to: number,
): number {
  return playDates.filter((d) => {
    const t = d.getTime();
    return t >= from && t < to;
  }).length;
}

const YEAR_MS = 365 * 86_400_000;

/** Pas sorti depuis `since` (ms) : jamais joué, ou dernière partie avant. */
function isAsleep(g: InsightGame, since: number): boolean {
  return g.lastPlayedAt ? g.lastPlayedAt.getTime() < since : true;
}

/** « 14 mois », « 2 ans ». */
function monthsOrYears(ms: number): string {
  const months = Math.floor(ms / (30 * 86_400_000));
  if (months < 24) return `${months} mois`;
  return `${Math.floor(months / 12)} ans`;
}

export type PartingCandidate = {
  id: string;
  name: string;
  /** Pourquoi lui : « Jamais sorti en 14 mois », « Noté 4/10, pas sorti depuis 2 ans ». */
  reason: string;
  /** Prix d'achat, si saisi : ce qu'une revente pourrait en partie rendre. */
  priceCents: number | null;
};

/** Sur 10 : à partir de 8/10, on ne propose jamais de s'en séparer. */
const KEEP_RATING = 8;
/** Sur 10 : 5/10 et moins, le jeu n'a pas convaincu. */
const LOW_RATING = 5;

/**
 * Les jeux qui pourraient quitter la collection : possédés depuis plus
 * d'un an, et soit jamais sortis, soit pas sortis depuis un an, soit mal
 * notés. Jamais un jeu noté 8/10 ou plus : celui-là, on l'aime, même s'il
 * dort. Les plus anciens sommeils d'abord, 8 au plus.
 *
 * Une suggestion, pas un verdict : la décision reste sur la fiche du jeu
 * (« Je m'en suis séparé »).
 */
export function partingCandidates(
  games: InsightGame[],
  now: Date = new Date(),
  max = 8,
): PartingCandidate[] {
  const yearAgo = now.getTime() - YEAR_MS;
  return games
    .filter((g) => g.addedAt && g.addedAt.getTime() <= yearAgo)
    .filter((g) => (g.rating ?? 0) < KEEP_RATING)
    .flatMap((g) => {
      const ownedFor = monthsOrYears(now.getTime() - g.addedAt!.getTime());
      const lowRated = g.rating != null && g.rating <= LOW_RATING;
      const score = lowRated ? `Noté ${formatRating(g.rating!)}` : null;
      const neverOut = !g.lastPlayedAt && g.playCount === 0 && !g.playedBefore;
      let reason: string | null = null;
      // Rang de sommeil : le plus ancien d'abord.
      let since = g.lastPlayedAt?.getTime() ?? g.addedAt!.getTime();
      if (neverOut) {
        reason = `Jamais sorti en ${ownedFor}`;
      } else if (g.lastPlayedAt && g.lastPlayedAt.getTime() < yearAgo) {
        reason = `Pas sorti depuis ${monthsOrYears(now.getTime() - g.lastPlayedAt.getTime())}`;
      } else if (!g.lastPlayedAt && g.playedBefore) {
        // Joué « avant le journal » : jamais ressorti depuis qu'on le tient.
        reason = `Pas ressorti depuis ${ownedFor}`;
      } else if (lowRated) {
        // Joué dans l'année, mais il n'a pas plu.
        since = now.getTime();
      } else {
        return [];
      }
      return [
        {
          id: g.id,
          name: g.name,
          reason:
            score && reason
              ? `${score}, ${reason.charAt(0).toLowerCase()}${reason.slice(1)}`
              : (score ?? reason!),
          priceCents: g.priceCents,
          since,
        },
      ];
    })
    .sort((a, b) => a.since - b.since || a.name.localeCompare(b.name, "fr"))
    .slice(0, max)
    .map(({ id, name, reason, priceCents }) => ({ id, name, reason, priceCents }));
}
