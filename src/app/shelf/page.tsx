// « La Bibliothèque » — vue étagère immersive de la collection (plein
// écran, hors du layout owner pour échapper au header/bottom-nav).
// Recréation du design handoff « Bibliothèque de jeux animée » avec les
// vraies données ; toute l'interaction vit dans ShelfView (client).
//
// Garde auth propre (même règle que le layout owner) : la collection est
// une donnée du propriétaire.
//
// Troisième vue de la ludothèque (grille / liste / étagère) : elle lit les
// mêmes paramètres d'URL que la grille, et n'expose que les jeux qui
// passent recherche et filtres. Ses propres pastilles affinent ensuite.

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { ShelfView, type ShelfGame } from "@/components/library/shelf-view";
import {
  applyLibraryFilters,
  hasActiveFilters,
  libraryHref,
  parseLibraryFilters,
} from "@/lib/library-filters";
import { listGames } from "@/server/games";
import { listAidSummaries } from "@/server/player-aid";
import { getRecommendationContext } from "@/server/recommendation-context";

export const metadata: Metadata = {
  title: "La Bibliothèque — Mon Petit Grenier",
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ShelfPage({ searchParams }: Props) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  // L'étagère ne range que la collection : le segment Tout / Collection /
  // Wishlist ne la concerne pas.
  const filters = { ...parseLibraryFilters(await searchParams), status: "all" as const };

  const [allGames, context, aids] = await Promise.all([
    listGames({ wishlist: false }),
    getRecommendationContext(),
    listAidSummaries(),
  ]);
  const games = applyLibraryFilters(allGames, filters);
  const filtered = hasActiveFilters(filters);

  // Ordre d'étagère : chaque jeu de base est suivi de ses extensions
  // possédées (petites boîtes reconnaissables, rangées à côté). Les
  // extensions orphelines (parent en wishlist/absent) restent standalone.
  const byId = new Map(games.map((g) => [g.id, g]));
  const placed = new Set<string>();
  const ordered: typeof games = [];
  for (const g of games) {
    if (g.parentGameId != null) continue;
    ordered.push(g);
    placed.add(g.id);
    for (const e of g.extensions) {
      const full = byId.get(e.id);
      if (full && !full.wishlist) {
        ordered.push(full);
        placed.add(full.id);
      }
    }
  }
  for (const g of games) {
    if (!placed.has(g.id)) ordered.push(g);
  }

  const shelfGames: ShelfGame[] = ordered.map((g) => ({
    id: g.id,
    name: g.name,
    minPlayers: g.minPlayers,
    maxPlayers: g.maxPlayers,
    time: g.durationMax ?? g.durationMin,
    complexity: g.complexity,
    rating: g.personalNote?.rating ?? null,
    type: g.types[0]?.name ?? "Jeu de société",
    typeNames: g.types.map((t) => t.name),
    pitch: aids.get(g.id)?.pitch ?? null,
    hasAid: aids.has(g.id),
    description: g.description,
    imageUrl: g.imageUrl,
    neverPlayed: !context.playedAtLeastOnceIds.has(g.id),
    isExtension: g.parentGameId != null,
    parentName: g.parentGame?.name ?? null,
  }));

  // Chips « Type » : les 6 tags les plus fréquents de la collection.
  const freq = new Map<string, number>();
  for (const g of shelfGames) {
    for (const t of g.typeNames) freq.set(t, (freq.get(t) ?? 0) + 1);
  }
  const typeOptions = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name]) => name);

  // Vitrine « à (re)sortir » : premier jeu de base jamais joué (priorité à
  // ceux qui ont une couverture — plus beaux exposés de face).
  const candidates = shelfGames.filter((g) => !g.isExtension && g.neverPlayed);
  const featuredId =
    candidates.find((g) => g.imageUrl != null)?.id ??
    candidates[0]?.id ??
    null;

  return (
    <ShelfView
      games={shelfGames}
      typeOptions={typeOptions}
      featuredId={featuredId}
      // Retour à la même vue de la ludothèque, filtres compris.
      backHref={libraryHref({ ...filters, view: "grid" })}
      filteredFrom={filtered ? allGames.length : null}
      clearFiltersHref="/shelf"
    />
  );
}
