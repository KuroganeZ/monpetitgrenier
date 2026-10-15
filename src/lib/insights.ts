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
};

export type Insight = {
  /** Identifiant stable de la règle (sert de clé de rendu et de test). */
  id:
    | "argent-dormant"
    | "meilleur-investissement"
    | "rythme"
    | "style-delaisse"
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
