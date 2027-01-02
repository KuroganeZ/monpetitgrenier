// Contenu de l'onglet « Le jeu » : description et notes personnelles.
//
// `showPersonalNote` est faux côté invité : la note /10 et le commentaire
// du propriétaire sont des données privées. La note est désormais dans
// la gestion personnelle, visible directement depuis chacun des onglets.

import { ExpandableText } from "@/components/shared/expandable-text";
import type { GameWithNote, GuestGame } from "@/server/games";

type Props = {
  game: GameWithNote;
  showPersonalNote?: boolean;
};

export function GameTabOverview({ game, showPersonalNote = true }: Props) {
  return <GameAbout game={game} comment={showPersonalNote ? game.personalNote?.comment : null} commentTitle="Mon commentaire" emptyMessage="Aucune description pour ce jeu. Édite-le pour en ajouter une." />;
}

export function WorkspaceGameOverview({ game, comment }: { game: GuestGame; comment?: string | null }) {
  return <GameAbout game={game} comment={comment} commentTitle="Commentaire de l’hôte" emptyMessage="Aucune description pour ce jeu." />;
}

function GameAbout({ game, comment, commentTitle, emptyMessage }: {
  game: Pick<GuestGame, "designer" | "publisher" | "description">;
  comment?: string | null;
  commentTitle: string;
  emptyMessage: string;
}) {
  return (
    <section className="min-w-0 space-y-4">
      <div className="min-w-0 space-y-3">
        <h2 className="font-heading text-2xl font-bold tracking-tight">À propos</h2>
        <div className="rounded-xl border bg-card p-4 text-base leading-7 sm:p-6">
          {game.designer || game.publisher ? (
            <dl className="mb-4 grid grid-cols-1 gap-2 border-b pb-3 text-sm sm:grid-cols-2">
              {game.designer && <div><dt className="text-xs font-semibold text-muted-foreground uppercase">Auteur</dt><dd className="[overflow-wrap:anywhere]">{game.designer}</dd></div>}
              {game.publisher && <div><dt className="text-xs font-semibold text-muted-foreground uppercase">Éditeur</dt><dd className="[overflow-wrap:anywhere]">{game.publisher}</dd></div>}
            </dl>
          ) : null}
          {game.description ? (
            <ExpandableText text={game.description} className="max-w-[72ch] text-foreground [overflow-wrap:anywhere]" />
          ) : (
            <p className="italic text-muted-foreground">{emptyMessage}</p>
          )}
        </div>
      </div>
      {comment ? (
        <div className="min-w-0 space-y-3">
          <h2 className="font-heading text-xl font-bold tracking-tight">{commentTitle}</h2>
          <p className="rounded-xl border bg-card p-4 text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{comment}</p>
        </div>
      ) : null}
    </section>
  );
}
