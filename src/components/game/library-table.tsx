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
//   - Actions : 2 boutons icons Voir + Éditer              [toujours visible]
//
// Sur mobile, on garde l'essentiel pour éviter un scroll horizontal pénible.
// L'utilisateur peut toujours basculer en grille via le toggle si besoin.
//
// Server Component : pas de JS pour la navigation, juste des <Link>. Chaque
// ligne contient deux liens explicites (nom + action Voir + action Éditer),
// plutôt qu'un stretch link unique qui complique la cohabitation avec des
// boutons d'action.

import Link from "next/link";
import { Dices, Edit, Eye, Puzzle, Star } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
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
    // table-fixed + largeurs explicites (via classes Tailwind sur les <th>) :
    // contrôle précis des proportions et évite que la dernière colonne
    // (Actions) se fasse pousser hors du wrapper par des cellules de Jeu
    // ou Tags trop larges.
    <div className="overflow-hidden rounded-lg bg-card shadow-xs">
      <table className="w-full table-fixed text-sm">
        <thead className="border-b bg-muted/30 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            {/* Jeu : largeur flexible, prend ce qui reste */}
            <th scope="col" className="px-3 py-2 text-left font-medium">
              Jeu
            </th>
            <th
              scope="col"
              className="w-20 whitespace-nowrap px-3 py-2 text-left font-medium"
            >
              Joueurs
            </th>
            <th
              scope="col"
              className="hidden w-24 whitespace-nowrap px-3 py-2 text-left font-medium sm:table-cell"
            >
              Durée
            </th>
            <th
              scope="col"
              className="hidden w-28 whitespace-nowrap px-3 py-2 text-left font-medium md:table-cell"
            >
              Complexité
            </th>
            <th
              scope="col"
              className="hidden w-56 px-3 py-2 text-left font-medium lg:table-cell"
            >
              Tags
            </th>
            <th
              scope="col"
              className="hidden w-16 whitespace-nowrap px-3 py-2 text-left font-medium sm:table-cell"
            >
              Note
            </th>
            <th
              scope="col"
              className="hidden w-24 whitespace-nowrap px-3 py-2 text-right font-medium sm:table-cell"
            >
              Actions
            </th>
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
  const detailHref = game.wishlist
    ? `/wishlist/${game.id}`
    : `/library/${game.id}`;
  const editHref = `/library/${game.id}/edit`;
  const rating = game.personalNote?.rating;

  return (
    <tr className="transition hover:bg-muted/40 focus-within:bg-muted/40">
      {/* Cellule Jeu : image + nom (Link) + extension. Le nom est cliquable
          comme l'icône Voir dans la colonne action — double affordance pour
          que l'utilisateur trouve naturellement comment ouvrir la fiche. */}
      {/* Sur téléphone, la colonne Actions disparaît (ses deux icônes de
          32 px mangeaient la place du nom) : c'est toute la cellule qui
          ouvre la fiche, via le ::after du lien étiré sur la cellule.
          Éditer reste accessible depuis la fiche. */}
      <td className="relative px-3 py-2">
        <div className="flex min-h-11 items-center gap-3">
          {game.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={game.thumbnailUrl ?? game.imageUrl}
              alt=""
              loading="lazy"
              className="size-10 shrink-0 rounded-md object-cover"
            />
          ) : (
            <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-mustard-50 to-mustard-100 text-mustard-700 dark:from-mustard-950 dark:to-mustard-900 dark:text-mustard-300">
              <Dices className="size-5 opacity-60" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <Link
              href={detailHref}
              className="flex min-w-0 items-center gap-1.5 font-medium after:absolute after:inset-0 hover:text-mustard-700 hover:underline dark:hover:text-mustard-400"
            >
              {game.parentGame ? (
                <Puzzle
                  className="size-3.5 shrink-0 text-muted-foreground"
                  aria-label={`Extension de ${game.parentGame.name}`}
                />
              ) : null}
              {/* Le span doit être block-level pour que truncate s'applique :
                  inline-level ignore overflow/text-overflow. min-w-0 + flex-1
                  pour qu'il prenne la place restante puis tronque. */}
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
              <details className="relative z-10 mt-0.5">
                <summary className="inline-flex cursor-pointer select-none items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                  <Puzzle className="size-3" />
                  {game.extensions.length} extension
                  {game.extensions.length > 1 ? "s" : ""}
                </summary>
                <ul className="mt-1 space-y-0.5 pl-4">
                  {game.extensions.map((ext) => (
                    <li key={ext.id}>
                      <Link
                        href={
                          ext.wishlist
                            ? `/wishlist/${ext.id}`
                            : `/library/${ext.id}`
                        }
                        className="inline-flex items-center gap-1.5 text-xs underline-offset-2 hover:underline"
                      >
                        {ext.name}
                        {ext.wishlist ? (
                          <span className="rounded-full bg-violet-100 px-1.5 text-[10px] text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                            wishlist
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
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
              "inline-flex items-center gap-0.5 text-mustard-600",
            )}
            aria-label={`Note perso ${rating} sur 5`}
          >
            <Star className="size-3.5 fill-mustard-500 text-mustard-500" />
            <span className="text-xs font-medium">{rating}</span>
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>

      {/* Actions : 2 boutons icon, taille compacte. Le td a px-3 (et pas
          px-2) pour aligner avec les autres cellules et garantir une marge
          intérieure à droite — sinon les boutons collent au bord du wrapper. */}
      <td className="hidden whitespace-nowrap px-3 py-2 text-right sm:table-cell">
        <div className="inline-flex items-center gap-1">
          <Link
            href={detailHref}
            aria-label={`Voir la fiche de ${game.name}`}
            title="Voir la fiche"
            className={buttonVariants({
              variant: "ghost",
              size: "icon-sm",
            })}
          >
            <Eye />
          </Link>
          <Link
            href={editHref}
            aria-label={`Éditer ${game.name}`}
            title="Éditer"
            className={buttonVariants({
              variant: "ghost",
              size: "icon-sm",
            })}
          >
            <Edit />
          </Link>
        </div>
      </td>
    </tr>
  );
}
