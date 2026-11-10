// Ma ludothèque — l'accueil de l'app.
//
// L'app s'ouvrait sur un tableau de bord, et la collection était rangée
// derrière un onglet, en tableau sans image. C'est l'inverse désormais :
// on ouvre l'app sur ses boîtes de jeux, et ce que disait le tableau de
// bord vient se poser dessus, seulement quand il a quelque chose à dire :
//   1. la prochaine soirée, en billet (s'il y en a une) ;
//   2. « On joue à quoi ce soir ? » : trois questions, et la ludothèque
//      se trie pour ce soir (?soir=1…) — l'ancienne page « Ce soir ? » ;
//   3. l'étagère « À tester » (l'ancienne page « Les oubliés ») ;
//   4. toute la collection, en couvertures, avec recherche et filtres.
// Sous le titre, la première observation du bilan, quand il y en a une.
//
// Collection ET wishlist, segmentées par Tout / Collection / Wishlist
// (?status=). Les filtres vivent dans l'URL (parseLibraryFilters) et
// s'appliquent côté serveur après chargement : moins de 200 jeux, inutile
// de compliquer la requête Prisma.

import Link from "next/link";
import {
  BookmarkPlus,
  Download,
  Library,
  ChevronDown,
  PackagePlus,
  Search,
  SearchX,
  TriangleAlert,
  X,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { LibraryFilters } from "@/components/game/library-filters";
import { LibraryColumnsPicker } from "@/components/game/library-columns-picker";
import { LibraryTable } from "@/components/game/library-table";
import { getLibraryColumns } from "@/lib/library-columns-cookie";
import { groupLibraryGames, reverseGroups } from "@/lib/library-groups";
import {
  CoverQuickActions,
  type QuickGame,
} from "@/components/library/cover-quick-actions";
import { GameCover } from "@/components/library/game-cover";
import {
  FoldAllButton,
  FoldBody,
  FoldToggle,
  LibraryFold,
} from "@/components/library/library-fold";
import { LibrarySelection } from "@/components/library/library-selection";
import { RatingTierLabel } from "@/components/library/rating-tier-label";
import { NextNightTicket } from "@/components/library/next-night-ticket";
import { TonightResults } from "@/components/library/tonight-results";
import { TonightSheet } from "@/components/library/tonight-sheet";
import {
  applyLibraryFilters,
  DEFAULT_LIBRARY_SORT,
  describeActiveFilters,
  foldExtensionsUnderParents,
  hasActiveFilters,
  libraryHref,
  parseLibraryFilters,
  sortLibraryGames,
  toFilterFacets,
  withoutPanelFilters,
} from "@/lib/library-filters";
import { findOrphanExtensions } from "@/lib/extensions";
import { parseTonightParams, pickTonight } from "@/lib/tonight";
import { isNightSoon } from "@/lib/night-window";
import { formatSinceShort } from "@/lib/format-date";
import { formatDuration, formatPlayersLong } from "@/lib/format-game";
import { listGames } from "@/server/games";
import { listGameTypes } from "@/server/game-types";
import { getNextNightSummary } from "@/server/home";
import { listAidSummaries } from "@/server/player-aid";
import {
  proposeGameAction,
  proposeGamesAction,
} from "@/app/(owner)/nights/[id]/actions";
import {
  deleteGamesAction,
  setGamesPlayedBeforeAction,
  setGamesRatingAction,
  setGamesStorageAction,
  setGamesWishlistAction,
  setTagOnGamesAction,
} from "./selection-actions";
import { getPlayAggregates, getTypicalPlayersCount } from "@/server/plays";
import { getRecommendationContext } from "@/server/recommendation-context";
import { cn } from "@/lib/utils";

export const metadata = {
  title: "Ma ludothèque — Mon Petit Grenier",
};

/** Boîtes sur l'étagère « À tester ». */
const REVIVE_COUNT = 8;

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LudothequePage({ searchParams }: Props) {
  const sp = await searchParams;
  const filters = parseLibraryFilters(sp);
  const tonight = parseTonightParams(sp);

  const [
    allGames,
    allTypes,
    playContext,
    playStats,
    nextNight,
    typicalPlayers,
    aids,
    tableColumns,
  ] = await Promise.all([
    listGames(),
    listGameTypes(),
    getRecommendationContext(),
    getPlayAggregates(),
    getNextNightSummary(),
    getTypicalPlayersCount(),
    listAidSummaries(),
    getLibraryColumns(),
  ]);

  const filtered = applyLibraryFilters(allGames, filters);
  // Ce que le panneau « Filtres » compte en direct : les jeux qui passent
  // la recherche et le segment, réduits aux champs que lisent ses filtres.
  const filterFacets = toFilterFacets(
    applyLibraryFilters(allGames, withoutPanelFilters(filters)),
  );
  // Extensions dont le jeu de base est visible : repliées sous lui (pas
  // d'entrée séparée). Le tri vient APRÈS le repli : seuls les jeux
  // réellement affichés participent à l'ordre.
  const displayGames = sortLibraryGames(
    foldExtensionsUnderParents(filtered),
    filters.sort,
    playStats,
  );
  // Sections selon le tri : A, B, C… ou « Jamais sortis », « ★★★★★ »…
  const sorted = groupLibraryGames(displayGames, filters.sort, playStats);
  const groups = filters.reverse ? reverseGroups(sorted) : sorted;
  const hasAnyFilter = hasActiveFilters(filters);
  // Pour l'état « Aucun jeu ne correspond » : chaque filtre se retire
  // d'un toucher, et « Tout effacer » garde la vue et le segment.
  const activeFilters = describeActiveFilters(filters, allTypes);
  const clearAllHref = libraryHref({
    ...withoutPanelFilters(filters),
    q: "",
    sort: DEFAULT_LIBRARY_SORT,
  });

  const owned = allGames.filter((g) => !g.wishlist);
  let totalPlays = 0;
  for (const s of playStats.values()) totalPlays += s.playCount;

  // « À tester » : le tri « Les oubliés d'abord » de la bibliothèque,
  // limité aux jeux de base possédés qui ne sont pas sortis récemment.
  // Une seule définition de « dormant » pour l'étagère et pour le tri.
  const revive = sortLibraryGames(
    owned.filter(
      (g) =>
        g.parentGameId == null && !playContext.recentlyPlayedGameIds.has(g.id),
    ),
    "dormance",
    playStats,
  ).slice(0, REVIVE_COUNT);

  // Le billet et l'étagère sont de la découverte : ils s'effacent dès
  // qu'on cherche ou qu'on filtre, pour laisser la place aux résultats.
  const discovery = !hasAnyFilter && filters.status === "all";

  // Extensions possédées sans leur jeu de base : injouables en l'état.
  // Calculé sur TOUTE la collection — c'est une anomalie de collection,
  // pas un résultat de recherche.
  const orphans = findOrphanExtensions(
    allGames.map((g) => ({
      id: g.id,
      name: g.name,
      wishlist: g.wishlist,
      parentGameId: g.parentGameId,
    })),
  );

  const neverPlayed = (id: string) => !playContext.playedAtLeastOnceIds.has(id);
  const playCount = (id: string) => playStats.get(id)?.playCount ?? 0;

  // Ce que le panneau d'actions rapides doit savoir de chaque boîte
  // affichée (appui long). Construit côté serveur : le composant client ne
  // reçoit que ces quelques champs, pas les fiches entières.
  const quickGames: Record<string, QuickGame> = {};
  for (const g of [...displayGames, ...revive]) {
    const duration = formatDuration(g.durationMin, g.durationMax);
    quickGames[g.id] = {
      id: g.id,
      name: g.name,
      src: g.thumbnailUrl ?? g.imageUrl,
      meta: [formatPlayersLong(g.minPlayers, g.maxPlayers), duration]
        .filter(Boolean)
        .join(" · "),
      href: g.wishlist ? `/wishlist/${g.id}` : `/library/${g.id}`,
      wishlist: g.wishlist,
      hasAid: aids.has(g.id),
      rating: g.personalNote?.rating ?? null,
    };
  }
  const quickNight = nextNight
    ? { id: nextNight.id, title: nextNight.title, gameIds: nextNight.gameIds }
    : null;

  // « Ce soir ? » : le moteur de l'ancienne page, appliqué aux jeux de
  // base possédés (une extension seule ne se sort pas) et sur l'étagère
  // (un jeu prêté n'est pas là ce soir).
  const tonightResults = tonight.query
    ? pickTonight(
        owned
          .filter((g) => g.parentGameId == null && g.loans.length === 0)
          .map((g) => {
            const agg = playStats.get(g.id);
            return {
              id: g.id,
              name: g.name,
              minPlayers: g.minPlayers,
              maxPlayers: g.maxPlayers,
              complexity: g.complexity,
              durationMin: g.durationMin,
              durationMax: g.durationMax,
              bestPlayers: g.bestPlayers,
              setupMinutes: g.setupMinutes,
              explainMinutes: g.explainMinutes,
              neverPlayed: neverPlayed(g.id),
              isRecentlyPlayed: playContext.recentlyPlayedGameIds.has(g.id),
              lastPlayedAt: agg?.lastPlayedAt ?? null,
              playCount: agg?.playCount ?? 0,
              priceCents: g.personalNote?.priceCents ?? null,
              rating: g.personalNote?.rating ?? null,
              imageUrl: g.imageUrl,
              thumbnailUrl: g.thumbnailUrl,
            };
          }),
        tonight.query,
      )
    : [];

  // Billet de la prochaine soirée : seulement si elle est proche (7 jours)
  // et si sa date est décidée. Plus loin, la page Soirées suffit ; ici il
  // prendrait la place des jeux.
  // Server Component : rendu par requête, lire l'heure ici est correct.
  const soonNight =
    nextNight &&
    !nextNight.datePending &&
    isNightSoon(nextNight.date, new Date())
      ? nextNight
      : null;
  // L'astuce de l'appui long, tant qu'aucun jeu n'est noté : après, le
  // geste est connu, et la ligne n'apporte plus rien.
  const showPressHint = !owned.some((g) => g.personalNote?.rating != null);

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-title font-semibold tracking-tight">
            Ma ludothèque
          </h1>
          <p className="mt-1 text-sm text-muted-foreground tabular-nums">
            {hasAnyFilter || filters.status !== "all"
              ? `${filtered.length} sur ${allGames.length} jeu${allGames.length > 1 ? "x" : ""}`
              : `${owned.length} jeu${owned.length > 1 ? "x" : ""} · ${totalPlays} partie${totalPlays > 1 ? "s" : ""}`}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Sur téléphone, une boîte « + » seule : le titre tient sur une
              ligne, et l'icône ne se confond pas avec le « + » de la barre
              du bas, qui enregistre une partie. */}
          <Link
            href="/library/new"
            aria-label="Ajouter un jeu"
            className={cn(buttonVariants({ size: "icon" }), "md:hidden")}
          >
            <PackagePlus />
          </Link>
          <Link
            href="/library/new"
            className={cn(buttonVariants(), "hidden md:inline-flex")}
          >
            <PackagePlus />
            Ajouter un jeu
          </Link>
        </div>
      </div>

      {tonight.query ? (
        <TonightResults
          query={tonight.query}
          results={tonightResults}
          defaultPlayers={typicalPlayers}
          nextNight={quickNight}
          proposeAction={proposeGameAction}
        />
      ) : (
        <>
          {/* Raccourcis : la prochaine soirée et « Ce soir ? » sur une
              seule ligne, au lieu de deux grandes cartes avant les jeux. */}
          {discovery && (soonNight || owned.length > 0) ? (
            <div
              className={cn(
                "grid gap-2",
                soonNight && owned.length > 0 ? "grid-cols-2" : "grid-cols-1",
              )}
            >
              {soonNight ? <NextNightTicket night={soonNight} /> : null}
              {owned.length > 0 ? (
                <TonightSheet
                  initial={null}
                  defaultPlayers={typicalPlayers}
                  defaultOpen={tonight.open}
                  variant="cta"
                />
              ) : null}
            </div>
          ) : null}

          {orphans.length > 0 ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-mustard-300 bg-mustard-50 p-3 text-sm dark:border-mustard-800 dark:bg-mustard-950/50">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-mustard-600 dark:text-mustard-400" />
              <div className="text-mustard-900 dark:text-mustard-200">
                <p className="font-medium">
                  {orphans.length} extension{orphans.length > 1 ? "s" : ""} sans
                  son jeu de base
                </p>
                <p className="mt-0.5">
                  {orphans.map((o, i) => (
                    <span key={o.extensionId}>
                      {i > 0 ? ", " : ""}
                      <Link
                        href={`/library/${o.extensionId}`}
                        className="underline underline-offset-2"
                      >
                        {o.extensionName}
                      </Link>
                      {o.parentName ? ` (il manque ${o.parentName})` : ""}
                    </span>
                  ))}
                </p>
              </div>
            </div>
          ) : null}

          {allGames.length > 0 ? (
            <LibraryFilters
              initial={filters}
              availableTypes={allTypes}
              facets={filterFacets}
            />
          ) : null}

          {discovery && revive.length > 0 ? (
            // Repliée par défaut : l'étagère prenait un écran entier avant
            // la collection. Son intertitre dit combien de jeux attendent.
            // L'espacement seulement une fois ouverte : fermée, la marge
            // de son contenu caché creusait un vide sous l'intertitre.
            <details className="group/ressortir open:space-y-3">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 select-none [&::-webkit-details-marker]:hidden">
                <h2 className="font-heading text-lg font-bold">À tester</h2>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {revive.length}
                </span>
                <ChevronDown
                  className="ml-auto size-4 text-muted-foreground transition group-open/ressortir:rotate-180"
                  aria-hidden
                />
              </summary>
              <Link
                href="/?sort=dormance"
                className="block text-sm font-medium text-muted-foreground underline-offset-4 hover:underline"
              >
                Voir tous les oubliés, du plus ancien au plus récent
              </Link>
              {/* Étagère horizontale, bord à bord : on fait défiler du pouce
              comme on parcourt une rangée de boîtes. */}
              <CoverQuickActions
                games={quickGames}
                nextNight={quickNight}
                proposeAction={proposeGameAction}
                className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {revive.map((g) => {
                  const last = playStats.get(g.id)?.lastPlayedAt ?? null;
                  return (
                    <GameCover
                      key={g.id}
                      game={g}
                      playCount={playCount(g.id)}
                      neverPlayed={neverPlayed(g.id)}
                      badge={last ? formatSinceShort(last) : null}
                      className="w-28 shrink-0 snap-start sm:w-32"
                    />
                  );
                })}
              </CoverQuickActions>
            </details>
          ) : null}

          {allGames.length === 0 ? (
            <EmptyState
              icon={Library}
              title="Ton grenier est vide, pour l'instant"
              description="Cherche ton premier jeu sur BoardGameGeek : sa fiche se remplit toute seule. Tu as déjà un compte BGG ? Importe toute ta collection d'un coup."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Link href="/library/new" className={buttonVariants()}>
                    <Search />
                    Chercher sur BoardGameGeek
                  </Link>
                  <Link
                    href="/library/new?collection=1#importer-collection"
                    className={buttonVariants({ variant: "outline" })}
                  >
                    <Download />
                    Importer ma collection
                  </Link>
                </div>
              }
            />
          ) : filtered.length === 0 &&
            !hasAnyFilter &&
            filters.status === "wishlist" ? (
            <EmptyState
              icon={BookmarkPlus}
              title="Ta wishlist est vide"
              description="Note ici les jeux qui te font envie : ils resteront à part de ta collection, prêts à être offerts ou achetés."
              action={
                <Link
                  href="/library/new?wishlist=1"
                  className={buttonVariants()}
                >
                  <BookmarkPlus />
                  Ajouter une envie
                </Link>
              }
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="Aucun jeu ne correspond"
              description={
                activeFilters.length > 0
                  ? "Retire un filtre pour élargir la recherche :"
                  : "Aucun jeu dans cette partie de la ludothèque."
              }
              action={
                activeFilters.length > 0 ? (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {activeFilters.map((a) => (
                      <Link
                        key={a.key}
                        href={libraryHref(a.without)}
                        scroll={false}
                        aria-label={`Retirer le filtre ${a.label}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-foreground bg-foreground px-3 text-sm font-medium text-background transition motion-safe:active:scale-97"
                      >
                        {a.label}
                        <X className="size-3.5" aria-hidden />
                      </Link>
                    ))}
                    {activeFilters.length > 1 ? (
                      <Link
                        href={clearAllHref}
                        scroll={false}
                        className="h-9 px-2 text-sm leading-9 text-muted-foreground underline-offset-4 hover:underline"
                      >
                        Tout effacer
                      </Link>
                    ) : null}
                  </div>
                ) : undefined
              }
            />
          ) : (
            <section className="space-y-3" aria-labelledby="collection">
              {discovery ? (
                <div className="space-y-0.5">
                  <h2
                    id="collection"
                    className="font-heading text-lg font-bold"
                  >
                    Toute la collection
                  </h2>
                  {/* Le geste ne se devine pas : on le dit, tant qu'aucun
                      jeu n'est noté (cf. showPressHint). */}
                  {showPressHint ? (
                    <>
                      <p className="text-xs text-muted-foreground md:hidden">
                        Garde le doigt sur une boîte pour la noter ou pour ses
                        actions rapides.
                      </p>
                      <p className="hidden text-xs text-muted-foreground md:block">
                        Clic droit sur une boîte pour la noter ou pour ses
                        actions rapides.
                      </p>
                    </>
                  ) : null}
                </div>
              ) : (
                <h2 id="collection" className="sr-only">
                  Résultats
                </h2>
              )}
              {/* Sections repliables (intertitres) ; la sélection multiple
                  porte sur les jeux affichés, filtres compris, et ignore ceux
                  des sections repliées : on n'agit que sur ce qu'on voit. */}
              <LibraryFold
                sort={filters.sort}
                groups={groups.map((group) => ({
                  key: group.key,
                  gameIds: group.games.map((g) => g.id),
                }))}
              >
                <LibrarySelection
                  gameIds={groups.flatMap((group) =>
                    group.games.map((g) => g.id),
                  )}
                  toolbarStart={<FoldAllButton />}
                  toolbarEnd={
                    filters.view === "table" ? (
                      <LibraryColumnsPicker columns={tableColumns} />
                    ) : null
                  }
                  nextNight={quickNight}
                  setPlayedBeforeAction={setGamesPlayedBeforeAction}
                  setWishlistAction={setGamesWishlistAction}
                  proposeAction={proposeGamesAction}
                  tags={allTypes}
                  places={[
                    ...new Set(
                      allGames.flatMap((g) =>
                        g.storageLocation ? [g.storageLocation] : [],
                      ),
                    ),
                  ].sort((a, b) => a.localeCompare(b, "fr"))}
                  setTagAction={setTagOnGamesAction}
                  setStorageAction={setGamesStorageAction}
                  setRatingAction={setGamesRatingAction}
                  deleteAction={deleteGamesAction}
                >
                  {filters.view === "table" ? (
                    <LibraryTable
                      groups={groups}
                      columns={tableColumns}
                      playStats={playStats}
                      sort={filters.sort}
                      reverse={filters.reverse}
                      sortHref={(sort) =>
                        libraryHref({
                          ...filters,
                          sort,
                          // Second clic sur la même colonne : l'ordre inverse.
                          reverse:
                            sort === filters.sort ? !filters.reverse : false,
                        })
                      }
                    />
                  ) : (
                    <CoverQuickActions
                      games={quickGames}
                      nextNight={quickNight}
                      proposeAction={proposeGameAction}
                      className="space-y-5"
                    >
                      {groups.map((group) => (
                        <section
                          key={group.key}
                          aria-label={group.label}
                          data-fold-section
                          className="space-y-2.5"
                        >
                          {/* Intertitre collé en haut de l'écran pendant qu'on
                              parcourt sa section (sous l'encoche en mode app).
                              Le toucher replie ou déplie la section. */}
                          <h3 className="sticky top-[calc(env(safe-area-inset-top)+4rem)] z-10 -mx-4 bg-ground/95 font-heading text-base font-bold">
                            <FoldToggle
                              groupKey={group.key}
                              className="flex min-h-10 w-full items-baseline gap-2 px-4 py-1.5"
                            >
                              {group.tier != null ? (
                                <RatingTierLabel
                                  tier={group.tier}
                                  label={group.label}
                                />
                              ) : (
                                group.label
                              )}
                              <span className="font-sans text-xs font-normal text-muted-foreground tabular-nums">
                                {group.games.length}
                              </span>
                            </FoldToggle>
                          </h3>
                          <FoldBody groupKey={group.key}>
                            {/* 14 px entre les boîtes au téléphone, 24 dès la tablette :
                                l'ombre portée de chaque boîte a besoin d'air. */}
                            <div className="grid grid-cols-3 gap-x-3.5 gap-y-5 sm:grid-cols-4 md:grid-cols-5 md:gap-x-6 md:gap-y-7 lg:grid-cols-6">
                              {group.games.map((g) => (
                                <GameCover
                                  key={g.id}
                                  game={g}
                                  playCount={playCount(g.id)}
                                  neverPlayed={!g.wishlist && neverPlayed(g.id)}
                                  hideFavorite={group.tier === 5}
                                />
                              ))}
                            </div>
                          </FoldBody>
                        </section>
                      ))}
                    </CoverQuickActions>
                  )}
                </LibrarySelection>
              </LibraryFold>
            </section>
          )}
        </>
      )}
    </div>
  );
}
