// Vue tableau dense de la bibliothèque/wishlist — alternative à la grille
// de cartes. Pensée pour les collections qui grossissent (50+ jeux) où
// l'aperçu en grille devient trop lourd à parcourir.
//
// Colonnes :
//   - Image (mini 40×30) + Nom (clic = navigation)        [toujours visible]
//   - Joueurs                                              [toujours visible]
//   - Durée                                                [≥ sm]
//   - Complexité (en dots)                                 [≥ md]
//   - Tags (capés à 3 via TagList)                         [≥ lg]
//   - Note perso (étoile)                                  [≥ sm]
//
// Sur mobile, on garde l'essentiel pour éviter un scroll horizontal pénible.
// L'utilisateur peut toujours basculer en grille via le toggle si besoin.
//
// Accessibilité : ligne entière cliquable via le pattern "stretch link"
// (un <Link> dans la cellule Nom avec un <span absolute inset-0>). Pas
// besoin de JavaScript ni de "use client", la sémantique HTML reste propre
// (un seul <a> par ligne, pas de tr/onClick).

import Link from "next/link";
import { ArrowRight, Dices, Puzzle, Star } from "lucide-react";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { TagList } from "@/components/game/tag-list";
import { formatDuration, formatPlayers } from "@/lib/format-game";
import { cn } from "@/lib/utils";
import type { GameWithNote } from "@/server/games";

type Props = {
  games: GameWithNote[];
};

export function LibraryTable({ games }: Props) {
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <table className="w-full text-sm">
        <thead className="border-b bg-muted/30 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th scope="col" className="px-3 py-2 text-left font-medium">
              Jeu
            </th>
            <th scope="col" className="px-3 py-2 text-left font-medium">
              Joueurs
            </th>
            <th
              scope="col"
              className="hidden px-3 py-2 text-left font-medium sm:table-cell"
            >
              Durée
            </th>
            <th
              scope="col"
              className="hidden px-3 py-2 text-left font-medium md:table-cell"
            >
              Complexité
            </th>
            <th
              scope="col"
              className="hidden px-3 py-2 text-left font-medium lg:table-cell"
            >
              Tags
            </th>
            <th
              scope="col"
              className="hidden px-3 py-2 text-left font-medium sm:table-cell"
            >
              Note
            </th>
            <th scope="col" className="w-10 px-2" aria-label="Action" />
          </tr>
        </thead>
        <tbody className="divide-y">
          {games.map((g) => (
            <LibraryTableRow key={g.id} game={g} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LibraryTableRow({ game }: { game: GameWithNote }) {
  const duration = formatDuration(game.durationMin, game.durationMax);
  // L'URL canonique dépend du statut wishlist. Si l'utilisateur se trompe
  // de page, /library et /wishlist se redirigent l'une l'autre.
  const href = game.wishlist
    ? `/wishlist/${game.id}`
    : `/library/${game.id}`;
  const rating = game.personalNote?.rating;

  return (
    <tr className="group relative transition hover:bg-muted/40 focus-within:bg-muted/40">
      {/* Cellule Jeu : image + nom + extension. Le Link étend son hitbox
          à toute la ligne via <span className="absolute inset-0"> — c'est
          le pattern "stretch link", sans JS. */}
      <td className="px-3 py-2">
        <div className="flex items-center gap-3">
          {game.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={game.imageUrl}
              alt=""
              loading="lazy"
              className="size-10 shrink-0 rounded-md object-cover"
            />
          ) : (
            <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-amber-50 to-amber-100 text-amber-700 dark:from-amber-950 dark:to-amber-900 dark:text-amber-300">
              <Dices className="size-5 opacity-60" />
            </div>
          )}
          <div className="min-w-0">
            <Link
              href={href}
              className="flex items-center gap-1.5 font-medium hover:text-amber-700 dark:hover:text-amber-400"
            >
              {game.parentGame ? (
                <Puzzle
                  className="size-3.5 shrink-0 text-muted-foreground"
                  aria-label={`Extension de ${game.parentGame.name}`}
                />
              ) : null}
              <span className="truncate">{game.name}</span>
              {/* Stretch link : couvre toute la <tr>. Sécurité : aria-hidden
                  pour que le screen-reader ne lise pas un lien fantôme. */}
              <span aria-hidden className="absolute inset-0" />
            </Link>
            {game.parentGame ? (
              <p className="truncate text-xs text-muted-foreground">
                Extension de {game.parentGame.name}
              </p>
            ) : null}
          </div>
        </div>
      </td>

      <td className="px-3 py-2 text-muted-foreground">
        {formatPlayers(game.minPlayers, game.maxPlayers)}
      </td>

      <td className="hidden px-3 py-2 text-muted-foreground sm:table-cell">
        {duration ?? "—"}
      </td>

      <td className="hidden px-3 py-2 md:table-cell">
        {game.complexity != null ? (
          <ComplexityDots value={game.complexity} />
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>

      <td className="hidden px-3 py-2 lg:table-cell">
        {/* Cap à 3 en table (encore plus serré qu'en grille où on cape à 4). */}
        <TagList tags={game.types} max={3} size="sm" />
      </td>

      <td className="hidden px-3 py-2 sm:table-cell">
        {rating ? (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 text-amber-600",
            )}
            aria-label={`Note perso ${rating} sur 5`}
          >
            <Star className="size-3.5 fill-amber-500 text-amber-500" />
            <span className="text-xs font-medium">{rating}</span>
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>

      <td className="px-2 py-2 text-muted-foreground">
        <ArrowRight className="size-4 transition group-hover:translate-x-0.5 group-hover:text-foreground" />
      </td>
    </tr>
  );
}
