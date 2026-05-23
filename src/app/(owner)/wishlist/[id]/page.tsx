// Fiche détaillée d'un jeu de la WISHLIST.
//
// Si le jeu n'est plus wishlist (déjà déplacé en bibliothèque), on
// redirige vers /library/[id]. L'URL canonique d'un jeu suit son statut.

import { notFound, redirect } from "next/navigation";
import { GameDetailView } from "@/components/game/game-detail-view";
import { getGameById } from "@/server/games";
import { getGamePlayCount } from "@/server/history";
import { deleteGameAction, toggleWishlistAction } from "./actions";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function WishlistGameDetailPage({ params }: Props) {
  const { id } = await params;
  const [game, playCount] = await Promise.all([
    getGameById(id),
    getGamePlayCount(id),
  ]);
  if (!game) notFound();

  // Redirect cross-section : un jeu non-wishlist n'a pas sa place ici.
  if (!game.wishlist) redirect(`/library/${id}`);

  return (
    <GameDetailView
      game={game}
      playCount={playCount}
      backHref="/wishlist"
      backLabel="Retour à la wishlist"
      deleteAction={deleteGameAction}
      redirectAfterDelete="/wishlist"
      toggleWishlistAction={toggleWishlistAction}
    />
  );
}
