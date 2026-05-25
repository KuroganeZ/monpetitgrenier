// Fiche détaillée d'un jeu de la BIBLIOTHÈQUE (collection).
//
// Si le jeu est marqué wishlist, on redirige vers /wishlist/[id] :
// une fiche par jeu, à l'URL canonique correspondant à son statut.

import { notFound, redirect } from "next/navigation";
import { GameDetailView } from "@/components/game/game-detail-view";
import {
  getGameById,
  listGamesLinkableAsExtension,
  listGamesLinkableAsParent,
} from "@/server/games";
import { getGamePlayCount } from "@/server/history";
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
  const [playCount, linkableGames] = await Promise.all([
    getGamePlayCount(id),
    isExtension
      ? listGamesLinkableAsParent(id)
      : listGamesLinkableAsExtension(id),
  ]);

  return (
    <GameDetailView
      game={game}
      playCount={playCount}
      backHref="/library"
      backLabel="Retour à la bibliothèque"
      deleteAction={deleteGameAction}
      redirectAfterDelete="/library"
      toggleWishlistAction={toggleWishlistAction}
      linkableGames={linkableGames}
      linkExtensionAction={linkExtensionAction}
      unlinkExtensionAction={unlinkExtensionAction}
    />
  );
}
