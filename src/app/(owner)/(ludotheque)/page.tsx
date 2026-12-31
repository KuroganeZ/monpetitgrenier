// Catalogue A (Club 57) : chercher et parcourir les boîtes d'abord. La
// sélection personnelle est un contexte latéral sur PC et un accès compact
// sur mobile. Les filtres, tris, chemins historiques et actions métier
// restent ceux de la ludothèque ; la table Ce soir vit dans Jouer.

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { pageTitle } from "@/lib/page-title";
import {
  Check,
  Download,
  Library,
  Search,
  SearchX,
  TriangleAlert,
  X,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { LibraryFilters } from "@/components/game/library-filters";
import { LibraryHeading } from "@/components/library/library-heading";
import { LIBRARY_CATALOGUE, LIBRARY_GRID, LIBRARY_GROUP, LIBRARY_GROUP_HEADING, LIBRARY_PAGE } from "@/components/library/library-layout";
import { LibraryColumnsPicker } from "@/components/game/library-columns-picker";
import { LibraryTable } from "@/components/game/library-table";
import { getLibraryColumns } from "@/lib/library-columns-cookie";
import { groupLibraryGames, reverseGroups } from "@/lib/library-groups";
import {
  CoverQuickActions,
  type QuickGame,
} from "@/components/library/cover-quick-actions";
import { GameCover } from "@/components/library/game-cover";
import { GameFocusControls } from "@/components/library/game-focus-controls";
import { EMPTY_FOCUS } from "@/lib/game-focus";
import { listGameFocuses } from "@/server/game-focus";
import {
  FoldAllButton,
  FoldBody,
  FoldToggle,
  LibraryFold,
} from "@/components/library/library-fold";
import { LibrarySelection } from "@/components/library/library-selection";
import { RatingTierLabel } from "@/components/library/rating-tier-label";
import { NextNightTicket } from "@/components/library/next-night-ticket";
import { isFocusShelf, libraryShelves, SHELVES, type ShelfKey } from "@/lib/library-shelves";
import { LibraryExplorePanel, LibraryExploreSummary } from "@/components/library/library-explore-panel";
import { LibraryReturnPosition } from "@/components/library/library-back-link";
import { SpotlightCard } from "@/components/library/spotlight-card";
import { TonightResults } from "@/components/library/tonight-results";
import { TonightSheet } from "@/components/library/tonight-sheet";
import { buildEnvies, countIncomplete } from "@/lib/envies";
import { typeSoftColorClasses } from "@/lib/type-colors";
import {
  applyLibraryFilters,
  DEFAULT_LIBRARY_SORT,
  describeActiveFilters,
  foldExtensionsUnderParents,
  hasActiveFilters,
  libraryHref,
  libraryGameHref,
  parseLibraryFilters,
  sortLibraryGames,
  toFilterFacets,
  withoutPanelFilters,
} from "@/lib/library-filters";
import { findOrphanExtensions } from "@/lib/extensions";
import { pickSpotlight } from "@/lib/spotlight";
import { parseTonightParams, pickTonight } from "@/lib/tonight";
import { isNightSoon } from "@/lib/night-window";
import { formatSinceShort } from "@/lib/format-date";
import { formatDuration, formatPlayersLong } from "@/lib/format-game";
import { listGames } from "@/server/games";
import { listGameTypes } from "@/server/game-types";
import { getNextNightSummary } from "@/server/home";
import { listNightsAwaitingRecap } from "@/server/nights";
import { RecapPrompt } from "@/components/night/recap-prompt";
import { RetroBanner } from "@/components/retro/retro-banner";
import { ChallengeTeaser } from "@/components/challenges/challenge-teaser";
import { closestChallenge } from "@/lib/challenges";
import { getChallenges } from "@/server/challenges";
import {
  proposeGameAction,
  proposeGamesAction,
} from "@/app/(owner)/nights/[id]/actions";
import {
  deleteGamesAction,
  setGamesPlayedBeforeAction,
  setGamesRatingAction,
  setGamesStorageAction,
  setTagOnGamesAction,
} from "./selection-actions";
import { getPlayAggregates, getTypicalPlayersCount } from "@/server/plays";
import { getRecommendationContext } from "@/server/recommendation-context";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: pageTitle(null, "Ma ludothèque") };

/** Cartes de la sélection personnelle en accueil. */
const SHELF_COUNT = 8;

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LudothequePage({ searchParams }: Props) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const ownerId = session.user.id;
  const sp = await searchParams;
  const filters = parseLibraryFilters(sp);
  const tonight = parseTonightParams(sp);

  const [
    allGames,
    allTypes,
    playContext,
    playStats,
    nextNight,
    awaitingRecap,
    typicalPlayers,
    tableColumns,
    challenges,
    focusRows,
  ] = await Promise.all([
    listGames(),
    listGameTypes(),
    getRecommendationContext(),
    getPlayAggregates(),
    getNextNightSummary(),
    // Server Component : rendu par requête, lire l'heure ici est correct.
    listNightsAwaitingRecap(new Date()),
    getTypicalPlayersCount(),
    getLibraryColumns(),
    // Server Component : rendu par requête, lire l'heure ici est correct.
    getChallenges(new Date()),
    listGameFocuses(ownerId),
  ]);
  // Le défi le plus proche d'être atteint, en une ligne (cf. /defis).
  const challenge = closestChallenge(challenges);

  const focusByGame = new Map(focusRows.map(g => [g.gameId, { play: g.play, learn: g.learn }]));
  const focusGuideIds = new Set(focusRows.filter(g => g.game.rulesGuide !== null).map(g => g.gameId));
  const focusShelf = isFocusShelf(filters.shelf);
  const shelves = libraryShelves(
    allGames, playContext.playedAtLeastOnceIds, playContext.recentlyPlayedGameIds, focusByGame,
  );
  const scope = shelves[filters.shelf ?? "collection"];
  // Une seule recherche dans les descriptions pour tous les compteurs.
  const matches = applyLibraryFilters(allGames, { ...filters, hideExtensions: false });
  const matchingIds = new Set(matches.map(game => game.id));
  const inScope = (game: (typeof allGames)[number]) =>
    matchingIds.has(game.id) && (!filters.hideExtensions || game.parentGameId == null);
  const filtered = scope.filter(inScope);
  const individualBoxes = focusShelf || filters.shelf === "extensions" || filters.shelf === "prets";
  const shelfCounts = (Object.keys(SHELVES) as ShelfKey[]).map(key => ({
    key,
    count: shelves[key].filter(g => key === "extensions" ? matchingIds.has(g.id) : inScope(g)).length,
  }));
  const detailHref = (id: string) => libraryGameHref(id, filters);
  // Ce que le panneau « Filtres » compte en direct : les jeux qui passent
  // la recherche et le segment, réduits aux champs que lisent ses filtres.
  const searchOnly = { ...withoutPanelFilters(filters), minComplexity: null, incomplete: false };
  const searchable = applyLibraryFilters(allGames, searchOnly);
  // Les facettes sont partagées entre les rayons : une boîte n'est pas
  // envoyée plusieurs fois avec tous ses tags. La recherche texte n'est
  // calculée qu'une fois, avant le brouillon de critères.
  const facets = toFilterFacets(searchable);
  const facetById = new Map(searchable.map((game, index) => [game.id, facets[index]]));
  const filterFacets = Object.fromEntries((Object.keys(SHELVES) as ShelfKey[]).map(key => [
    key, shelves[key].flatMap(game => {
      const facet = facetById.get(game.id);
      return facet ? [facet] : [];
    }),
  ])) as Record<ShelfKey, ReturnType<typeof toFilterFacets>>;
  // Extensions dont le jeu de base est visible : repliées sous lui (pas
  // d'entrée séparée). Le tri vient APRÈS le repli : seuls les jeux
  // réellement affichés participent à l'ordre.
  const displayGames = sortLibraryGames(
    individualBoxes ? filtered : foldExtensionsUnderParents(filtered),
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
    shelf: undefined,
    incomplete: false,
    minComplexity: null,
    q: "",
    sort: DEFAULT_LIBRARY_SORT,
  });

  const owned = allGames;
  let totalPlays = 0;
  for (const s of playStats.values()) totalPlays += s.playCount;

  // La sélection manuelle remplace le grand rayon automatique.
  // Les jeux dormants gardent leur accès secondaire dans les suggestions.
  const upcoming = shelves.bientot.slice(0, SHELF_COUNT);

  // Le jeu mis en avant, le billet et les rayons sont de la découverte :
  // ils s'effacent dès qu'on cherche ou qu'on filtre, pour laisser la
  // place aux résultats.
  const discovery = !hasAnyFilter;

  // Ce qu'on peut sortir ce soir : les jeux de base, présents sur
  // l'étagère (un jeu prêté n'est pas là).
  const onShelf = shelves.disponibles;
  // Les envies : des pastilles qui filtrent la collection et se cumulent.
  // Elles restent sous les yeux tant qu'une d'elles est posée, pour en
  // ajouter ou en retirer ; une recherche ou un autre filtre les efface.
  const allEnvies = buildEnvies(scope, allTypes, filters);
  const envies =
    discovery || allEnvies.some((e) => e.active) ? allEnvies : [];
  // Les jeux que les envies ne savent pas classer : fiches à compléter.
  const incompleteCount = countIncomplete(allGames);
  // Le jeu mis en avant : un des mieux notés parmi ceux qui ne sont pas
  // sortis récemment. Server Component : rendu par requête, lire l'heure
  // ici est correct.
  const classic = discovery && sp.accueil === "classique";
  const spotlight = classic
    ? pickSpotlight(
        onShelf
          .filter((g) => !playContext.recentlyPlayedGameIds.has(g.id))
          .map((g) => ({
            id: g.id,
            rating: g.personalNote?.rating ?? null,
            lastPlayedAt: playStats.get(g.id)?.lastPlayedAt ?? null,
            game: g,
          })),
        new Date(),
      )
    : null;

  // Extensions possédées sans leur jeu de base : injouables en l'état.
  // Calculé sur TOUTE la collection — c'est une anomalie de collection,
  // pas un résultat de recherche.
  const orphans = findOrphanExtensions(
    allGames.map((g) => ({
      id: g.id,
      name: g.name,
      parentGameId: g.parentGameId,
    })),
  );

  const neverPlayed = (id: string) => !playContext.playedAtLeastOnceIds.has(id);
  const playCount = (id: string) => playStats.get(id)?.playCount ?? 0;

  // Ce que le panneau d'actions rapides doit savoir de chaque boîte
  // affichée (appui long). Construit côté serveur : le composant client ne
  // reçoit que ces quelques champs, pas les fiches entières.
  const quickGames: Record<string, QuickGame> = {};
  for (const g of displayGames) {
    const duration = formatDuration(g.durationMin, g.durationMax);
    quickGames[g.id] = {
      id: g.id,
      name: g.name,
      src: g.thumbnailUrl ?? g.imageUrl,
      meta: [formatPlayersLong(g.minPlayers, g.maxPlayers), duration]
        .filter(Boolean)
        .join(" · "),
      href: detailHref(g.id),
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
    <div data-library-page className={LIBRARY_PAGE}>
      <LibraryHeading />
      <LibraryReturnPosition />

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
          {allGames.length > 0 ? (
            <LibraryFilters
              initial={filters}
              availableTypes={allTypes}
              facets={filterFacets}
              incompleteCount={incompleteCount}
              statusLabel={hasAnyFilter
                ? `${filtered.length} sur ${allGames.length} jeu${allGames.length > 1 ? "x" : ""}`
                : `${owned.length} jeu${owned.length > 1 ? "x" : ""} · ${totalPlays} partie${totalPlays > 1 ? "s" : ""}`}
            />
          ) : null}

          {/* La recherche et les résultats restent au-dessus de tous les
              blocs de découverte, y compris le rappel de bilan. */}
          {discovery && awaitingRecap[0] ? (
            <RecapPrompt nightId={awaitingRecap[0].id} title={awaitingRecap[0].title} />
          ) : null}

          {/* Le favori historique /?soir=1 garde son questionnaire, sans
              imposer un grand bloc de recommandations au catalogue. */}
          {tonight.open && <TonightSheet initial={null} defaultPlayers={typicalPlayers} defaultOpen variant="pill" />}

          {discovery && !tonight.open && <LibraryExploreSummary count={shelves.bientot.length} />}

          {focusShelf && (
            <nav aria-label="Intentions à explorer" className="flex flex-wrap gap-2">
              {([
                ["bientot", "Tout"],
                ["bientot-jouer", "Jouer"],
                ["bientot-apprendre", "Apprendre"],
              ] as const).map(([key, label]) => {
                const active = filters.shelf === key;
                const count = shelfCounts.find(s => s.key === key)?.count ?? 0;
                return (
                  <Link key={key} href={libraryHref({ ...filters, shelf: key })}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm font-semibold",
                      active ? "border-cherry bg-cherry text-white" : "bg-card hover:border-foreground/40",
                    )}
                  >{label} {filters.q === "" ? <span className="tabular-nums text-xs">{count}</span> : null}</Link>
                );
              })}
            </nav>
          )}

          {/* Les envies : un toucher en pose une, un second la retire, et
              elles se cumulent. En tête, « Choisis pour moi » : les envies
              filtrent, lui classe les jeux pour ce soir. Elles défilent du
              pouce au téléphone, s'enroulent dès la tablette. */}
          {owned.length > 0 && filtered.length > 0 && filters.q === "" && (discovery || envies.length > 0) ? (
            <nav aria-label="Une envie ?" className="hidden min-w-0 md:block">
              <details open={envies.some(e => e.active)} className="group/envies rounded-lg border bg-card px-3">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm font-semibold">
                <span>Filtres rapides · Une envie ?</span>
                <span className="text-xs text-muted-foreground group-open/envies:hidden">Ouvrir</span>
                <span className="hidden text-xs text-muted-foreground group-open/envies:inline">Replier</span>
              </summary>
              {/* Au téléphone la rangée défile : le fondu à droite le dit
                  (un masque, pour ne pas dépendre de la couleur du fond). */}
              <ul className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pr-12 pb-1 [mask-image:linear-gradient(to_right,black_calc(100%-3rem),transparent)] [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:pb-0 md:[mask-image:none] [&::-webkit-scrollbar]:hidden">
                {envies.map((e) => (
                  <li key={e.key} className="shrink-0">
                    <Link
                      href={libraryHref(e.target)}
                      scroll={false}
                      aria-current={e.active ? "true" : undefined}
                      title={e.active ? "Retirer cette envie" : undefined}
                      className={cn(
                        buttonVariants({ variant: "outline" }),
                        "h-11 rounded-full md:h-9",
                        // Posée : un aplat d'encre et une coche. La forme
                        // dit l'état, pas la teinte.
                        e.active
                          ? "border-ink bg-ink text-ink-foreground hover:bg-ink/90 hover:text-ink-foreground dark:border-foreground dark:bg-foreground dark:text-background dark:hover:bg-foreground/90 dark:hover:text-background"
                          : // Au repos, une envie qui est un tag prend la
                            // teinte de sa catégorie ; les autres restent
                            // sur papier.
                            e.category
                            ? typeSoftColorClasses(e.category)
                            : null,
                      )}
                    >
                      {e.active ? (
                        <Check className="size-3.5" strokeWidth={3} aria-hidden />
                      ) : null}
                      {e.emoji ? <span aria-hidden>{e.emoji}</span> : null}
                      {e.label}
                      {e.active ? null : (
                        // Sur une pastille teintée, le compteur garde la
                        // couleur du texte : l'atténuer le ferait passer
                        // sous le contraste requis.
                        <span
                          className={cn(
                            "text-xs font-normal tabular-nums",
                            !e.category && "text-muted-foreground",
                          )}
                        >
                          {e.count}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
              {discovery && shelves.ressortir.length > 0 ? (
                <Link href="/?rayon=ressortir&sort=dormance" className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground underline underline-offset-4">
                  Suggestions : {shelves.ressortir.length} jeux à ressortir
                </Link>
              ) : null}
              {discovery && incompleteCount > 0 ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  {incompleteCount} jeu{incompleteCount > 1 ? "x" : ""} sans durée
                  ou sans complexité : les envies ne{" "}
                  {incompleteCount > 1 ? "les" : "le"} comptent pas.{" "}
                  <Link
                    href={libraryHref({
                      ...filters,
                      incomplete: true,
                      hideExtensions: true,
                    })}
                    className="font-medium underline underline-offset-2"
                  >
                    Compléter {incompleteCount > 1 ? "ces fiches" : "cette fiche"}
                  </Link>
                </p>
              ) : null}
              </details>
            </nav>
          ) : null}

          {discovery && orphans.length > 0 ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-mustard-300 bg-mustard-50 p-3 text-sm dark:border-mustard-300/35 dark:bg-mustard-300/10">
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

          <div className={discovery && !tonight.open ? LIBRARY_CATALOGUE : "min-w-0"}>
          <div className="min-w-0" data-library-catalogue>
          {allGames.length === 0 ? (
            <EmptyState
              icon={Library}
              mascot="accueillir"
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
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title={focusShelf && scope.length === 0 ? "Rien de prévu pour le moment" : "Aucun jeu ne correspond"}
              description={
                focusShelf && scope.length === 0
                  ? "Choisis des jeux dans la collection avec les boutons Jouer ou Apprendre."
                  : activeFilters.length > 0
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
                        className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full border border-foreground bg-foreground px-3 text-sm font-medium text-background [overflow-wrap:anywhere]"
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
            <section
              className="space-y-2"
              aria-label={discovery ? "La collection" : "Résultats"}
            >
              {/* Le geste ne se devine pas : on le dit, tant qu'aucun jeu
                  n'est noté (cf. showPressHint). */}
              {discovery && showPressHint ? (
                <>
                  <p className="text-xs text-muted-foreground md:hidden">
                    Garde le doigt sur une carte pour la noter ou pour ses
                    actions rapides.
                  </p>
                  <p className="hidden text-xs text-muted-foreground md:block">
                    Clic droit sur une carte pour la noter ou pour ses actions
                    rapides.
                  </p>
                </>
              ) : null}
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
                  // Le titre partage la ligne des outils : avant, il
                  // occupait la sienne, au-dessus d'une barre presque vide.
                  toolbarStart={
                    <div className="flex min-w-0 flex-wrap items-center gap-1">
                      <h2 className="min-w-0 font-heading text-xl font-extrabold wrap-anywhere">
                        {filters.shelf ? SHELVES[filters.shelf] : "Collection"}
                      </h2>
                      <FoldAllButton />
                    </div>
                  }
                  toolbarEnd={
                    filters.view === "table" ? (
                      <LibraryColumnsPicker columns={tableColumns} />
                    ) : null
                  }
                  nextNight={quickNight}
                  setPlayedBeforeAction={setGamesPlayedBeforeAction}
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
                      detailHref={detailHref}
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
                          className={LIBRARY_GROUP}
                        >
                          {/* Intertitre sous la barre de recherche (hauteur
                              mesurée), sauf sur les écrans très courts.
                              Le toucher replie ou déplie la section. */}
                          <h3
                            data-tier={group.tier}
                            className={cn(
                              LIBRARY_GROUP_HEADING,
                              filters.sort === "note" ? "rating-band rounded-2xl" : "-mx-4 bg-ground/95",
                            )}
                          >
                            <FoldToggle
                              groupKey={group.key}
                              className="flex min-h-10 w-full items-baseline gap-2 px-4 py-1.5"
                            >
                              {filters.sort === "note" ? (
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
                            {/* Deux cartes par ligne au téléphone : il faut la
                                place d'écrire « 2 à 4 joueurs » en entier. */}
                            {/* Une recherche doit confirmer les résultats sans
                                avatars fantômes ni réorganisation animée. */}
                            <div className={LIBRARY_GRID}>
                              {group.games.map((g) => (
                                <GameCover
                                  key={g.id}
                                  game={g}
                                  href={detailHref(g.id)}
                                  catalogue
                                  playCount={playCount(g.id)}
                                  neverPlayed={neverPlayed(g.id)}
                                  quietNeverPlayed
                                  showPlayedStatus={focusShelf}
                                  className="h-full"
                                  cornerAction={<GameFocusControls gameId={g.id} gameName={g.name} focus={focusByGame.get(g.id) ?? EMPTY_FOCUS} guideHref={focusGuideIds.has(g.id) ? `/library/${g.id}/guide` : undefined} compact />}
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
          </div>
          {discovery && !tonight.open && (
            <aside aria-label="Contexte du catalogue" className="min-w-0 space-y-3">
              <div className="hidden lg:block">
                <LibraryExplorePanel count={shelves.bientot.length} items={upcoming.map(game => ({ game, href: detailHref(game.id), focus: focusByGame.get(game.id) ?? EMPTY_FOCUS,
                  guideHref: focusGuideIds.has(game.id) ? `/library/${game.id}/guide` : undefined,
                }))} />
              </div>
              {classic && spotlight && <SpotlightCard game={spotlight.game} reason={spotlightReason(playCount(spotlight.id), playStats.get(spotlight.id)?.lastPlayedAt ?? null, neverPlayed(spotlight.id))} />}
              {classic && soonNight && <NextNightTicket night={soonNight} />}
              <RetroBanner />
              {owned.length > 0 && challenge && <ChallengeTeaser challenge={challenge} />}
            </aside>
          )}
          </div>
        </>
      )}
    </div>
  );
}

/** Pourquoi ce jeu est mis en avant, en quelques mots (accès classique historique). */
function spotlightReason(playCount: number, lastPlayedAt: Date | null, neverPlayed: boolean): string {
  if (playCount === 1) return "Joué 1 seule fois";
  if (lastPlayedAt) return `Pas sorti depuis ${formatSinceShort(lastPlayedAt)}`;
  return neverPlayed ? "Jamais sorti" : "À ressortir";
}
