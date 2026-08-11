// Fiche détaillée d'un jeu de la WISHLIST.
//
// Si le jeu n'est plus wishlist (déjà déplacé en bibliothèque), on
// redirige vers /library/[id]. L'URL canonique d'un jeu suit son statut.

import { notFound, redirect } from "next/navigation";
import { GameDetailView } from "@/components/game/game-detail-view";
import {
  getGameById,
  getGamePlayHistory,
  getGamePlayStats,
  listGamesLinkableAsExtension,
  listGamesLinkableAsParent,
} from "@/server/games";
import { listPlays } from "@/server/plays";
import {
  deleteGameAction,
  deletePlayAction,
  linkExtensionAction,
  logPlayAction,
  toggleWishlistAction,
  unlinkExtensionAction,
} from "./actions";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function WishlistGameDetailPage({ params }: Props) {
  const { id } = await params;
  const game = await getGameById(id);
  if (!game) notFound();

  // Redirect cross-section : un jeu non-wishlist n'a pas sa place ici.
  if (!game.wishlist) redirect(`/library/${id}`);

  const isExtension = game.parentGameId !== null;
  const [playStats, playHistory, plays, linkableGames] = await Promise.all([
    getGamePlayStats(id),
    getGamePlayHistory(id),
    listPlays(id),
    isExtension
      ? listGamesLinkableAsParent(id)
      : listGamesLinkableAsExtension(id),
  ]);

  return (
    <GameDetailView
      game={game}
      playStats={playStats}
      playHistory={playHistory}
      plays={plays}
      logPlayAction={logPlayAction}
      deletePlayAction={deletePlayAction}
      backHref="/wishlist"
      backLabel="Retour à la wishlist"
      deleteAction={deleteGameAction}
      redirectAfterDelete="/wishlist"
      toggleWishlistAction={toggleWishlistAction}
      linkableGames={linkableGames}
      linkExtensionAction={linkExtensionAction}
      unlinkExtensionAction={unlinkExtensionAction}
    />
  );
}
