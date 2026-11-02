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
import { parseGameTab } from "@/lib/game-detail-tabs";
import {
  deleteGameAction,
  deletePlayAction,
  linkExtensionAction,
  logPlayAction,
  toggleWishlistAction,
  unlinkExtensionAction,
} from "./actions";
import { setWishSettingsAction } from "@/app/(owner)/listes/actions";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function WishlistGameDetailPage({
  params,
  searchParams,
}: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const activeTab = parseGameTab(sp.onglet);
  const game = await getGameById(id);
  if (!game) notFound();

  // Redirect cross-section : un jeu non-wishlist n'a pas sa place ici.
  if (!game.wishlist) redirect(`/library/${id}`);

  const isExtension = game.parentGameId !== null;

  // Chargements conditionnels — meme logique que /library/[id].
  const needPlays = activeTab === "parties";
  const needLinkable = activeTab === "jeu";
  const [playStats, playHistory, plays, linkableGames] = await Promise.all([
    getGamePlayStats(id),
    getGamePlayHistory(id, needPlays ? 10 : 1),
    needPlays ? listPlays(id) : Promise.resolve([]),
    needLinkable
      ? isExtension
        ? listGamesLinkableAsParent(id)
        : listGamesLinkableAsExtension(id)
      : Promise.resolve([]),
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
      activeTab={activeTab}
      pathname={`/wishlist/${id}`}
      searchParams={sp}
      wishSettingsAction={setWishSettingsAction}
    />
  );
}
