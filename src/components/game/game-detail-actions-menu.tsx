// Menu « ⋯ » du hero : prêt / éditer / étagère / séparation / supprimer.
//
// Extrait de game-detail-view pour alléger l'orchestrateur. Server
// Component dont un enfant est client (DeleteGameDialog) : il appelle une
// Server Action.
//
// <details> natif, enveloppé dans DismissibleDetails : Échap, un clic ou
// un focus en dehors le referment. Ne pas lui ajouter d'attribut `open`
// conditionnel : ce serait un mismatch d'hydratation.

import { bggGameUrl } from "@/lib/bgg-url";
import Link from "next/link";
import { Edit, ExternalLink, MoreHorizontal } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { DismissibleDetails } from "@/components/shared/dismissible-details";
import {
  DeleteGameDialog,
  type DeleteGameAction,
} from "@/components/game/delete-game-dialog";

type Props = {
  gameId: string;
  /** Identifiant BGG : ajoute « Voir sur BoardGameGeek ». */
  bggId?: number | null;
  gameName: string;
  deleteAction: DeleteGameAction;
  redirectAfterDelete: string;
  /**
   * « Prêter… » ou « Rendu », préparé par la page hôte (elle seule a les
   * prénoms du carnet et le prêt en cours).
   */
  loanControl?: React.ReactNode;
  /** « Je m'en suis séparé » ou « Il est revenu », préparé par la page. */
  partControl?: React.ReactNode;
};

export function GameDetailActionsMenu({
  gameId,
  bggId,
  gameName,
  deleteAction,
  redirectAfterDelete,
  loanControl,
  partControl,
}: Props) {
  return (
    <DismissibleDetails className="absolute right-4 top-4 z-20 sm:right-7 sm:top-7">
      <summary
        aria-label="Plus d'actions"
        className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full border bg-background transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden"
      >
        <MoreHorizontal className="size-4" />
      </summary>
      <div className="animate-fade-up absolute right-0 mt-2 flex w-56 max-w-[calc(100vw-4rem)] flex-col items-stretch gap-1.5 rounded-xl bg-card p-2 shadow-lg">
        {loanControl}
        <Link
          href={`/library/${gameId}/edit`}
          className={buttonVariants({ variant: "outline", size: "default" })}
        >
          <Edit />
          Éditer
        </Link>
        {bggId != null ? (
          <a
            href={bggGameUrl(bggId)}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", size: "default" })}
          >
            <ExternalLink />
            Voir sur BoardGameGeek
          </a>
        ) : null}
        {partControl}
        <DeleteGameDialog
          gameId={gameId}
          gameName={gameName}
          action={deleteAction}
          redirectAfterDelete={redirectAfterDelete}
        />
      </div>
    </DismissibleDetails>
  );
}
