// Contenu de l'onglet « Le jeu » : description et notes personnelles.
//
// `showPersonalNote` est faux côté invité : la note /10 et le commentaire
// du propriétaire sont des données privées. Côté propriétaire, la note
// d'un jeu en collection se pose ici d'un toucher (GameRatingInput).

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
        <h2 className="font-serif text-2xl font-bold tracking-tight">
          À propos
        </h2>
        <div className="rounded-2xl border bg-card p-5 text-base leading-7 sm:p-7">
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
          <h2 className="font-serif text-2xl font-bold tracking-tight">
            Mes notes
          </h2>
          <div className="space-y-4 rounded-2xl border bg-card p-5">
            {/* Notée d'un toucher, sans ouvrir le formulaire d'édition. */}
            <GameRatingInput gameId={game.id} rating={note?.rating ?? null} />

            {note?.comment ? (
              <p className="border-t pt-3 text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
                {note.comment}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
