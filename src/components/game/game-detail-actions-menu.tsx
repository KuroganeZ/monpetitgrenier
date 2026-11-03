// Menu « ⋯ » du hero : wishlist / prêt / éditer / étagère / supprimer.
//
// Extrait de game-detail-view pour alléger l'orchestrateur. Server
// Component dont deux enfants sont clients (ToggleWishlistButton,
// DeleteGameDialog) : ils appellent des Server Actions.
//
// <details> natif, enveloppé dans DismissibleDetails : Échap, un clic ou
// un focus en dehors le referment. Ne pas lui ajouter d'attribut `open`
// conditionnel : ce serait un mismatch d'hydratation.

import Link from "next/link";
import { Edit, LibraryBig, MoreHorizontal } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { DismissibleDetails } from "@/components/shared/dismissible-details";
import {
  DeleteGameDialog,
  type DeleteGameAction,
} from "@/components/game/delete-game-dialog";
import {
  ToggleWishlistButton,
  type ToggleWishlistAction,
} from "@/components/game/toggle-wishlist-button";

type Props = {
  gameId: string;
  gameName: string;
  isWishlist: boolean;
  toggleWishlistAction: ToggleWishlistAction;
  deleteAction: DeleteGameAction;
  redirectAfterDelete: string;
  /**
   * « Prêter… » ou « Rendu », préparé par la page hôte (elle seule a les
   * prénoms du carnet et le prêt en cours). Absent sur une fiche wishlist.
   */
  loanControl?: React.ReactNode;
};

export function GameDetailActionsMenu({
  gameId,
  gameName,
  isWishlist,
  toggleWishlistAction,
  deleteAction,
  redirectAfterDelete,
  loanControl,
}: Props) {
  return (
    <DismissibleDetails className="absolute right-3 top-3 z-20 sm:right-5 sm:top-5">
      <summary
        aria-label="Plus d'actions"
        className="flex size-9 cursor-pointer list-none items-center justify-center rounded-full border bg-background/80 backdrop-blur transition hover:bg-background [&::-webkit-details-marker]:hidden"
      >
        <MoreHorizontal className="size-4" />
      </summary>
      <div className="animate-fade-up absolute right-0 mt-2 flex w-56 flex-col items-stretch gap-1.5 rounded-xl bg-card p-2 shadow-lg">
        <ToggleWishlistButton
          gameId={gameId}
          isWishlist={isWishlist}
          action={toggleWishlistAction}
        />
        {loanControl}
        <Link
          href={`/library/${gameId}/edit`}
          className={buttonVariants({ variant: "outline", size: "default" })}
        >
          <Edit />
          Éditer
        </Link>
        {!isWishlist ? (
          <Link
            href={`/shelf?jeu=${gameId}`}
            className={buttonVariants({ variant: "outline", size: "default" })}
          >
            <LibraryBig />
            Voir en étagère
          </Link>
        ) : null}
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
