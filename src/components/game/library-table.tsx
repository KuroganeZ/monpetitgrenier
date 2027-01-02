// Vue tableau de la ludothèque : une ligne par jeu, les colonnes au choix.
//
// La colonne « Jeu » (image + nom) est toujours là ; les autres se
// choisissent dans le panneau « Colonnes » (cf. lib/library-columns.ts)
// et le choix est gardé par appareil, dans un cookie.
//
// Toute la ligne ouvre la fiche du jeu : plus de colonne « Actions »
// (Voir / Éditer) — Éditer reste dans la fiche. Quand les colonnes
// choisies dépassent la largeur de l'écran, le tableau défile de côté
// dans son cadre, et la colonne du nom reste collée à gauche.
//
// Server Component : seuls la ligne (clic), le bouton « Colonnes » et le
// repli des sections (cf. library-fold) sont des composants client.

import { formatRating, formatRatingValue } from "@/lib/rating";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Dices,
  Puzzle,
} from "lucide-react";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { RatingTierLabel } from "@/components/library/rating-tier-label";
import { GameImage } from "@/components/game/game-image";
import { LibraryTableRow } from "@/components/game/library-table-row";
import { LibraryTableScroller } from "@/components/game/library-table-scroller";
import { FoldBody, FoldToggle } from "@/components/library/library-fold";
import { TagList } from "@/components/game/tag-list";
import { formatRelativeTime } from "@/lib/format-date";
import {
  formatBggRating,
  formatDuration,
  formatPlayers,
  formatPrice,
} from "@/lib/format-game";
import type { LibrarySort, LibrarySortableGame } from "@/lib/library-filters";
import {
  COLUMN_SORTS,
  LIBRARY_COLUMNS,
  libraryTableMinWidthRem,
  NAME_COLUMN_MIN_REM,
  type LibraryColumn,
} from "@/lib/library-columns";
import type { LibraryGroup } from "@/lib/library-groups";
import { cn } from "@/lib/utils";
import type { GameWithNote } from "@/server/games";

type LibraryTableGame = LibrarySortableGame & Pick<GameWithNote, "imageUrl" | "thumbnailUrl" | "parentGame"> & { types: Pick<GameWithNote["types"][number], "id" | "name" | "category" | "emoji">[]; extensions: { id: string; name: string }[] };

type PlayStats = { playCount: number; lastPlayedAt: Date | null };

type Props = {
  /** Jeux déjà rangés en sections selon le tri (cf. groupLibraryGames). */
  groups: LibraryGroup<LibraryTableGame>[];
  columns: LibraryColumn[];
  /** Parties enregistrées par jeu (journal Play). */
  playStats: Map<string, PlayStats>;
  /** Le tri en cours, pour marquer sa colonne. */
  sort: LibrarySort;
  reverse: boolean;
  /** L'adresse de la ludothèque triée ainsi (un second clic inverse). */
  sortHref: (sort: LibrarySort) => string;
  detailHref: (gameId: string) => string;
  guest?: boolean;
};

/** Le sens naturel de chaque tri, pour aria-sort. */
const DESCENDING: LibrarySort[] = ["note", "bgg", "parties", "prix"];

/** En-tête cliquable : trie par sa colonne, puis inverse au second clic. */
function SortHeader({
  label,
  sort,
  current,
  reverse,
  href,
  ghost = false,
}: {
  label: string;
  sort: LibrarySort;
  current: LibrarySort;
  reverse: boolean;
  href: string;
  /** Dans la copie collante de l'en-tête : hors de la tabulation. */
  ghost?: boolean;
}) {
  const active = sort === current;
  const Arrow = DESCENDING.includes(sort) !== reverse ? ArrowDown : ArrowUp;
  return (
    <Link
      href={href}
      prefetch={href.startsWith("/l/") ? false : undefined}
      scroll={false}
      tabIndex={ghost ? -1 : undefined}
      className={cn(
        "inline-flex min-h-8 items-center gap-1 uppercase transition hover:text-foreground",
        active && "text-foreground",
      )}
    >
      {label}
      {active ? <Arrow className="size-3.5 shrink-0" aria-hidden /> : null}
    </Link>
  );
}

function ariaSort(
  sort: LibrarySort | undefined,
  current: LibrarySort,
  reverse: boolean,
): "ascending" | "descending" | undefined {
  if (sort !== current) return undefined;
  return DESCENDING.includes(sort) !== reverse ? "descending" : "ascending";
}

// Fond opaque pour toutes les cellules : la colonne du nom, collée à
// gauche, passe au-dessus des autres quand on fait défiler le tableau.
// Un fond translucide laisserait voir le texte glisser dessous.
const CELL =
  "bg-card px-3 py-2 transition-colors group-hover:bg-[color-mix(in_oklab,var(--muted)_60%,var(--card))]";
const STICKY = "sticky left-0 z-[1]";
const DASH = <span className="text-muted-foreground">—</span>;

export function LibraryTable({
  groups,
  columns,
  playStats,
  sort,
  reverse,
  sortHref,
  detailHref,
  guest = false,
}: Props) {
  const shown = LIBRARY_COLUMNS.filter((c) => columns.includes(c.id) && (!guest || !["parties","derniere","prix","rangement"].includes(c.id)));
  const minWidth = `${libraryTableMinWidthRem(columns)}rem`;

  // La ligne d'en-tête, pour le tableau et pour sa copie collante (ghost) :
  // mêmes largeurs, donc mêmes colonnes au pixel près.
  function headerRow(ghost: boolean) {
    return (
      <tr>
        <th
          scope="col"
          className={cn(
            STICKY,
            "bg-[color-mix(in_oklab,var(--muted)_40%,var(--card))] px-3 py-2 text-left font-medium",
          )}
          style={{ minWidth: `${NAME_COLUMN_MIN_REM}rem` }}
          aria-sort={ghost ? undefined : ariaSort("nom", sort, reverse)}
        >
          <SortHeader
            label="Jeu"
            sort="nom"
            current={sort}
            reverse={reverse}
            href={sortHref("nom")}
            ghost={ghost}
          />
        </th>
        {shown.map((c) => (
          <th
            key={c.id}
            scope="col"
            className="whitespace-nowrap bg-[color-mix(in_oklab,var(--muted)_40%,var(--card))] px-3 py-2 text-left font-medium"
            style={{ width: `${c.widthRem}rem` }}
            aria-sort={ghost ? undefined : ariaSort(COLUMN_SORTS[c.id], sort, reverse)}
          >
            {COLUMN_SORTS[c.id] ? (
              <SortHeader
                label={c.label}
                sort={COLUMN_SORTS[c.id]!}
                current={sort}
                reverse={reverse}
                href={sortHref(COLUMN_SORTS[c.id]!)}
                ghost={ghost}
              />
            ) : (
              c.label
            )}
          </th>
        ))}
      </tr>
    );
  }

  return (
    <LibraryTableScroller
        header={
          <table className="w-full table-fixed text-sm" style={{ minWidth }}>
            <thead className="border-b text-xs uppercase tracking-wide text-muted-foreground">
              {headerRow(true)}
            </thead>
          </table>
        }
      >
        <table className="w-full table-fixed text-sm" style={{ minWidth }}>
          <thead className="border-b text-xs uppercase tracking-wide text-muted-foreground">
            {headerRow(false)}
          </thead>
          {/* Un <tbody> par section : son intertitre est une ligne d'en-tête
              sur toute la largeur. Le libellé reste collé à gauche quand le
              tableau défile de côté ; le toucher replie la section. */}
          {groups.map((group) => (
            <tbody
              key={group.key}
              data-fold-section
              className="divide-y border-b last:border-b-0"
            >
              <tr>
                <th
                  scope="colgroup"
                  colSpan={shown.length + 1}
                  className={cn(
                    "px-0 py-1.5 text-left",
                    sort === "note"
                      ? "rating-band"
                      : "bg-[color-mix(in_oklab,var(--muted)_25%,var(--card))]",
                  )}
                  data-tier={group.tier}
                >
                  <FoldToggle
                    groupKey={group.key}
                    className="sticky left-0 inline-flex min-h-8 items-baseline gap-2 px-3 font-heading text-sm font-bold"
                  >
                    {sort === "note" ? (
                      <RatingTierLabel tier={group.tier} label={group.label} />
                    ) : (
                      group.label
                    )}
                    <span className="font-sans text-xs font-normal text-muted-foreground tabular-nums">
                      {group.games.length}
                    </span>
                  </FoldToggle>
                </th>
              </tr>
              <FoldBody groupKey={group.key}>
                {group.games.map((g) => (
                  <GameRow
                    key={g.id}
                    game={g}
                    detailHref={detailHref(g.id)}
                    extensionHref={guest ? detailHref : undefined}
                    columns={shown.map((c) => c.id)}
                    stats={playStats.get(g.id) ?? null}
                  />
                ))}
              </FoldBody>
            </tbody>
          ))}
        </table>
    </LibraryTableScroller>
  );
}

function GameRow({
  game,
  columns,
  stats,
  detailHref,
  extensionHref,
}: {
  game: LibraryTableGame;
  detailHref: string;
  extensionHref?: (id: string) => string;
  columns: LibraryColumn[];
  stats: PlayStats | null;
}) {
  return (
    <LibraryTableRow
      href={detailHref}
      gameId={game.id}
      gameName={game.name}
      className="group cursor-pointer"
    >
      <td className={cn(CELL, STICKY)}>
        <div className="flex min-h-11 items-center gap-3">
          <span className="relative size-10 shrink-0 overflow-hidden rounded-md">
            {/* Pastille de la sélection multiple (cf. LibrarySelection). */}
            <span
              data-select-mark
              aria-hidden
              className="absolute inset-0 z-10 hidden items-center justify-center rounded-md border-2 border-field bg-background/70"
            >
              <Check className="size-5 opacity-0" strokeWidth={3} />
            </span>
            {(game.imageUrl ?? game.thumbnailUrl) ? (
              <GameImage
                imageUrl={game.imageUrl}
                thumbnailUrl={game.thumbnailUrl}
                sizes="40px"
              />
            ) : (
              <span className="flex size-full items-center justify-center bg-gradient-to-br from-mustard-50 to-mustard-100 text-mustard-700 dark:from-mustard-300/15 dark:to-mustard-300/5 dark:text-mustard-300">
                <Dices className="size-5 opacity-60" />
              </span>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <Link
              href={detailHref}
              prefetch={detailHref.startsWith("/l/") ? false : undefined}
              className="flex min-w-0 items-center gap-1.5 font-medium group-hover:text-mustard-700 dark:group-hover:text-mustard-400"
            >
              {game.parentGame ? (
                <Puzzle
                  className="size-3.5 shrink-0 text-muted-foreground"
                  aria-label={`Extension de ${game.parentGame.name}`}
                />
              ) : null}
              {/* Le span doit être block-level pour que truncate s'applique :
                  inline-level ignore overflow/text-overflow. */}
              <span className="min-w-0 flex-1 truncate">{game.name}</span>
            </Link>
            {game.parentGame ? (
              <p className="truncate text-xs text-muted-foreground">
                Extension de {game.parentGame.name}
              </p>
            ) : null}
            {/* Dépliant extensions : mêmes règles que la grille (les
                extensions du jeu sont rangées ici plutôt qu'en lignes
                indépendantes, cf. foldExtensionsUnderParents). */}
            {game.extensions.length > 0 ? (
              <details className="mt-0.5">
                <summary className="inline-flex cursor-pointer select-none items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                  <Puzzle className="size-3" />
                  {game.extensions.length} extension
                  {game.extensions.length > 1 ? "s" : ""}
                </summary>
                <ul className="mt-1 space-y-0.5 pl-4">
                  {game.extensions.map((ext) => (
                    <li key={ext.id}>
                      <Link
                        href={extensionHref ? extensionHref(ext.id) : `/library/${ext.id}`} prefetch={extensionHref ? false : undefined}
                        className="inline-flex items-center gap-1.5 text-xs underline-offset-2 hover:underline"
                      >
                        {ext.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
        </div>
      </td>

      {columns.map((col) => (
        <td key={col} className={cn(CELL, "text-muted-foreground")}>
          <Cell column={col} game={game} stats={stats} />
        </td>
      ))}
    </LibraryTableRow>
  );
}

function Cell({
  column,
  game,
  stats,
}: {
  column: LibraryColumn;
  game: LibraryTableGame;
  stats: PlayStats | null;
}) {
  switch (column) {
    case "joueurs":
      return (
        <span className="tabular-nums">
          {formatPlayers(game.minPlayers, game.maxPlayers)}
        </span>
      );

    case "duree":
      return formatDuration(game.durationMin, game.durationMax) ?? DASH;

    case "complexite":
      return game.complexity != null ? (
        <ComplexityDots value={game.complexity} />
      ) : (
        DASH
      );

    case "age":
      return game.minAge != null ? (
        <span className="tabular-nums">{game.minAge}+</span>
      ) : (
        DASH
      );

    case "tags":
      // Deux tags courts sur une ligne, puis « +N » : empilés sur trois
      // lignes, ils débordaient sur la colonne voisine et donnaient des
      // lignes de hauteurs inégales.
      return game.types.length > 0 ? (
        <TagList tags={game.types} max={2} size="sm" nowrap />
      ) : (
        DASH
      );

    case "note": {
      const rating = game.personalNote?.rating;
      return rating ? (
        <span
          className="inline-flex items-center gap-0.5 text-mustard-600"
          aria-label={`Note perso ${formatRatingValue(rating)} sur 10`}
        >
          {/* Moutarde foncé : le 600 restait sous 4,5:1 sur la carte. */}
          <span className="text-xs font-medium tabular-nums whitespace-nowrap text-mustard-800 dark:text-mustard-300">
            {formatRating(rating)}
          </span>
        </span>
      ) : (
        DASH
      );
    }

    case "bgg":
      return game.bggRating != null ? (
        <span className="tabular-nums">{formatBggRating(game.bggRating)}</span>
      ) : (
        DASH
      );

    case "parties":
      return stats && stats.playCount > 0 ? (
        <span className="font-medium text-foreground tabular-nums">
          {stats.playCount}
        </span>
      ) : (
        DASH
      );

    case "derniere":
      return stats?.lastPlayedAt ? (
        <span className="whitespace-nowrap">
          {formatRelativeTime(stats.lastPlayedAt)}
        </span>
      ) : game.playedBefore ? (
        <span className="whitespace-nowrap">Avant le journal</span>
      ) : (
        DASH
      );

    case "prix": {
      const cents = game.personalNote?.priceCents;
      return cents != null ? (
        <span className="tabular-nums">{formatPrice(cents)}</span>
      ) : (
        DASH
      );
    }

    case "rangement":
      return game.storageLocation ? (
        <span className="block truncate" title={game.storageLocation}>
          {game.storageLocation}
        </span>
      ) : (
        DASH
      );
  }
}
