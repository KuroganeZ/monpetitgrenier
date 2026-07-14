// Fiche détaillée d'un jeu de la BIBLIOTHÈQUE (collection).
//
// Si le jeu est marqué wishlist, on redirige vers /wishlist/[id] :
// une fiche par jeu, à l'URL canonique correspondant à son statut.

import { notFound, redirect } from "next/navigation";
import { GameDetailView } from "@/components/game/game-detail-view";
import Link from "next/link";
import { PlayerAidView } from "@/components/player-aid/player-aid-view";
import { getPlayerAid } from "@/server/player-aid";
import { isPlayerAidEmpty } from "@/lib/validation/player-aid";
import { NotebookPen } from "lucide-react";
import {
  getGameById,
  getGamePlayHistory,
  getGamePlayStats,
  listGamesLinkableAsExtension,
  listGamesLinkableAsParent,
} from "@/server/games";
import {
  deleteGameAction,
  linkExtensionAction,
  regenerateAidShareCodeAction,
  toggleWishlistAction,
  unlinkExtensionAction,
} from "./actions";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LibraryGameDetailPage({
  params,
  searchParams,
}: Props) {
  const { id } = await params;
  const expertMode = (await searchParams).aidMode === "expert";
  const game = await getGameById(id);
  if (!game) notFound();

  // Redirect cross-section : un jeu wishlist n'a pas sa place ici.
  if (game.wishlist) redirect(`/wishlist/${id}`);

  // La liste des jeux candidats pour la liaison d'extension dépend du
  // statut du jeu courant (extension ou jeu de base potentiel).
  const isExtension = game.parentGameId !== null;
  const [playStats, playHistory, linkableGames, playerAid] = await Promise.all([
    getGamePlayStats(id),
    getGamePlayHistory(id),
    isExtension
      ? listGamesLinkableAsParent(id)
      : listGamesLinkableAsExtension(id),
    getPlayerAid(id),
  ]);

  const editAidHref = `/library/${id}/aid/edit`;
  // Une aide vidée (toutes sections vides) est traitée comme absente : on
  // ré-affiche le CTA d'ajout au lieu d'un bloc invisible sans lien d'édition.
  const hasAid = playerAid !== null && !isPlayerAidEmpty(playerAid.aid);

  return (
    <div className="flex flex-col gap-8">
      <GameDetailView
        game={game}
        playStats={playStats}
        playHistory={playHistory}
        backHref="/library"
        backLabel="Retour à la bibliothèque"
        deleteAction={deleteGameAction}
        redirectAfterDelete="/library"
        toggleWishlistAction={toggleWishlistAction}
        linkableGames={linkableGames}
        linkExtensionAction={linkExtensionAction}
        unlinkExtensionAction={unlinkExtensionAction}
        tableModeHref={hasAid ? `/library/${id}/table` : null}
      />
      {hasAid ? (
        <PlayerAidView
          aid={playerAid.aid}
          editHref={editAidHref}
          tableHref={`/library/${id}/table`}
          shareCode={playerAid.shareCode}
          regenerateShareAction={regenerateAidShareCodeAction.bind(null, id)}
          expert={expertMode}
        />
      ) : (
        <Link
          href={editAidHref}
          className="flex items-center gap-3 rounded-xl border border-dashed bg-card px-5 py-4 transition hover:border-foreground/40 hover:bg-muted/50"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
            <NotebookPen className="size-4" />
          </div>
          <div>
            <p className="font-medium">Ajouter une aide de jeu</p>
            <p className="text-xs text-muted-foreground">
              Ordre du tour, actions, FAQ — un rappel rapide pour la table.
            </p>
          </div>
        </Link>
      )}
    </div>
  );
}
