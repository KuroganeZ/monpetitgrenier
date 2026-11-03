// Contenu de l'onglet « Le jeu » : description et notes personnelles.
//
// `showPersonalNote` est faux côté invité : la note /5 et le commentaire
// du propriétaire sont des données privées. Côté propriétaire, la note
// d'un jeu en collection se pose ici d'un toucher (GameRatingInput).

import { formatStars } from "@/lib/rating";
import { Star } from "lucide-react";
import { ExpandableText } from "@/components/shared/expandable-text";
import { GameRatingInput } from "@/components/game/game-rating-input";
import type { GameWithNote } from "@/server/games";

type Props = {
  game: GameWithNote;
  showPersonalNote?: boolean;
};

export function GameTabOverview({ game, showPersonalNote = true }: Props) {
  const note = game.personalNote;

  return (
    <section className="animate-fade-up grid grid-cols-1 gap-4 [animation-delay:180ms] lg:grid-cols-3">
      {/* Description (2/3 sur desktop, pleine largeur sans les notes) */}
      <div
        className={showPersonalNote ? "space-y-3 lg:col-span-2" : "space-y-3 lg:col-span-3"}
      >
        <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
          À propos
        </h2>
        <div className="rounded-xl bg-card shadow-xs p-5 text-sm leading-relaxed">
          {game.description ? (
            <ExpandableText text={game.description} className="text-foreground" />
          ) : (
            <p className="italic text-muted-foreground">
              Aucune description pour ce jeu. Édite-le pour en ajouter une.
            </p>
          )}
        </div>
      </div>

      {/* Mes notes (1/3 sur desktop) */}
      {showPersonalNote ? (
        <div className="space-y-3">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Mes notes
          </h2>
          <div className="space-y-3 rounded-xl bg-card shadow-xs p-5">
            {!game.wishlist ? (
              // Notée d'un toucher, sans ouvrir le formulaire d'édition.
              <GameRatingInput gameId={game.id} rating={note?.rating ?? null} />
            ) : note?.rating ? (
              <div
                className="inline-flex items-center gap-1 text-mustard-600"
                aria-label={`Note perso ${formatStars(note.rating)} sur 5`}
              >
                {/* Demi-étoiles : la note est stockée de 1 à 10. */}
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={
                      "size-5 " +
                      (note.rating! >= (i + 1) * 2
                        ? "fill-mustard-500 text-mustard-500"
                        : "text-muted-foreground/30")
                    }
                  />
                ))}
                <span className="ml-1 text-sm font-medium text-foreground">
                  {formatStars(note.rating)}/5
                </span>
              </div>
            ) : (
              <p className="text-sm italic text-muted-foreground">
                Pas encore de note.
              </p>
            )}

            {note?.comment ? (
              <p className="border-t pt-3 text-sm leading-relaxed">
                {note.comment}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
