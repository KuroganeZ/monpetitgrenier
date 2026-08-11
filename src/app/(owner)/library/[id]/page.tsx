// Fiche détaillée d'un jeu de la BIBLIOTHÈQUE (collection).
//
// Si le jeu est marqué wishlist, on redirige vers /wishlist/[id] :
// une fiche par jeu, à l'URL canonique correspondant à son statut.

import { notFound, redirect } from "next/navigation";
import { GameDetailView } from "@/components/game/game-detail-view";
import { PlayerAidView } from "@/components/player-aid/player-aid-view";
import { getPlayerAid } from "@/server/player-aid";
import { isPlayerAidEmpty } from "@/lib/validation/player-aid";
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
  const [playStats, playHistory, plays, linkableGames, playerAid] =
    await Promise.all([
      getGamePlayStats(id),
      getGamePlayHistory(id),
      listPlays(id),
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
        plays={plays}
        logPlayAction={logPlayAction}
        deletePlayAction={deletePlayAction}
        backHref="/library"
        backLabel="Retour à la bibliothèque"
        deleteAction={deleteGameAction}
        redirectAfterDelete="/library"
        toggleWishlistAction={toggleWishlistAction}
        linkableGames={linkableGames}
        linkExtensionAction={linkExtensionAction}
        unlinkExtensionAction={unlinkExtensionAction}
        tableModeHref={hasAid ? `/library/${id}/table` : null}
        editAidHref={editAidHref}
        pitch={hasAid ? (playerAid.aid.pitch ?? null) : null}
      />
      {/* L'aide complète — cible de l'ancre « Voir l'aide » du hero. Le CTA
          de création (si pas d'aide) est la carte ambre dans GameDetailView. */}
      {hasAid ? (
        <div id="aide" className="scroll-mt-20">
          <PlayerAidView
            aid={playerAid.aid}
            editHref={editAidHref}
            tableHref={`/library/${id}/table`}
            shareCode={playerAid.shareCode}
            regenerateShareAction={regenerateAidShareCodeAction.bind(null, id)}
            expert={expertMode}
          />
        </div>
      ) : null}
    </div>
  );
}
