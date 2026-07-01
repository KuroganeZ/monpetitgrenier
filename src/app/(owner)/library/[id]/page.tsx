// Fiche détaillée d'un jeu de la BIBLIOTHÈQUE (collection).
//
// Si le jeu est marqué wishlist, on redirige vers /wishlist/[id] :
// une fiche par jeu, à l'URL canonique correspondant à son statut.

import { notFound, redirect } from "next/navigation";
import { GameDetailView } from "@/components/game/game-detail-view";
import { PlayerAidView } from "@/components/player-aid/player-aid-view";
import { getPlayerAidMock } from "@/lib/player-aid/mocks";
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
  toggleWishlistAction,
  unlinkExtensionAction,
} from "./actions";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function LibraryGameDetailPage({ params }: Props) {
  const { id } = await params;
  const game = await getGameById(id);
  if (!game) notFound();

  // Redirect cross-section : un jeu wishlist n'a pas sa place ici.
  if (game.wishlist) redirect(`/wishlist/${id}`);

  // La liste des jeux candidats pour la liaison d'extension dépend du
  // statut du jeu courant (extension ou jeu de base potentiel).
  const isExtension = game.parentGameId !== null;
  const [playStats, playHistory, linkableGames] = await Promise.all([
    getGamePlayStats(id),
    getGamePlayHistory(id),
    isExtension
      ? listGamesLinkableAsParent(id)
      : listGamesLinkableAsExtension(id),
  ]);

  // Aide de jeu (slice 1 : mockée par slug ; V2 = getPlayerAid(game.id)).
  const playerAid = getPlayerAidMock(game);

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
      />
      <PlayerAidView aid={playerAid} />
    </div>
  );
}
