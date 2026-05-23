// Fiche détaillée d'un jeu de la BIBLIOTHÈQUE (collection).
//
// Si le jeu est marqué wishlist, on redirige vers /wishlist/[id] :
// une fiche par jeu, à l'URL canonique correspondant à son statut.

import { notFound, redirect } from "next/navigation";
import { GameDetailView } from "@/components/game/game-detail-view";
import { getGameById } from "@/server/games";
import { getGamePlayCount } from "@/server/history";
import { deleteGameAction, toggleWishlistAction } from "./actions";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function LibraryGameDetailPage({ params }: Props) {
  const { id } = await params;
  // Parallélisé : les deux prennent l'id de l'URL, indépendantes.
  const [game, playCount] = await Promise.all([
    getGameById(id),
    getGamePlayCount(id),
  ]);
  if (!game) notFound();

  // Redirect cross-section : un jeu wishlist n'a pas sa place ici.
  if (game.wishlist) redirect(`/wishlist/${id}`);

  return (
    <GameDetailView
      game={game}
      playCount={playCount}
      backHref="/library"
      backLabel="Retour à la bibliothèque"
      deleteAction={deleteGameAction}
      redirectAfterDelete="/library"
      toggleWishlistAction={toggleWishlistAction}
    />
  );
}
