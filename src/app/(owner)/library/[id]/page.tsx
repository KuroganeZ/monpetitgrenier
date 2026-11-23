// Fiche détaillée d'un jeu de la BIBLIOTHÈQUE (collection).
//
// Si le jeu est marqué wishlist, on redirige vers /wishlist/[id] :
// une fiche par jeu, à l'URL canonique correspondant à son statut.

import { notFound, redirect } from "next/navigation";
import { GameDetailView } from "@/components/game/game-detail-view";
import { PlayerAidView } from "@/components/player-aid/player-aid-view";
import { getPlayerAid } from "@/server/player-aid";
import { getRulesGuide } from "@/server/rules-guide";
import { RulesGuideCard } from "@/components/rules-guide/rules-guide-card";
import { incompleteCoverage } from "@/lib/validation/rules-guide";
import { isPlayerAidEmpty } from "@/lib/validation/player-aid";
import {
  getGameById,
  getGamePlayHistory,
  getGamePlayStats,
  listGamesLinkableAsExtension,
  listGamesLinkableAsParent,
} from "@/server/games";
import { listPlays } from "@/server/plays";
import { listPlayerNames } from "@/server/players";
import { LendGameDialog } from "@/components/game/lend-game-dialog";
import { ReturnLoanButton } from "@/components/game/return-loan-button";
import { BringGameBackButton } from "@/components/game/bring-game-back-button";
import { PartGameDialog } from "@/components/game/part-game-dialog";
import { RulebookLinks } from "@/components/player-aid/rulebook-links";
import { listRulebooks } from "@/server/rulebooks";
import { listGameVideos } from "@/server/game-videos";
import { RuleVideosManager } from "@/components/game/rule-videos";
import { getOpenReturnNote } from "@/server/loans";
import { ReturnNote } from "@/components/game/return-note";
import { formatFullDate } from "@/lib/format-date";
import { buildHref, parseGameTab } from "@/lib/game-detail-tabs";
import { RulesBot } from "@/components/game/rules-bot";
import { getBotUsage, isRulesBotConfigured } from "@/server/rules-bot";
import { pickBotVideo } from "@/lib/rules-bot";
import {
  keepBotAnswerAction,
  addGameVideoAction,
  removeGameVideoAction,
  bringGameBackAction,
  clearReturnNoteAction,
  deleteGameAction,
  partGameAction,
  deletePlayAction,
  lendGameAction,
  linkExtensionAction,
  logPlayAction,
  regenerateAidShareCodeAction,
  returnLoanAction,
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
  const sp = await searchParams;
  const expertMode = sp.aidMode === "expert";
  const activeTab = parseGameTab(sp.onglet);
  const pathname = `/library/${id}`;
  const game = await getGameById(id);
  if (!game) notFound();

  // Redirect cross-section : un jeu wishlist n'a pas sa place ici.
  if (game.wishlist) redirect(`/wishlist/${id}`);

  // La liste des jeux candidats pour la liaison d'extension dépend du
  // statut du jeu courant (extension ou jeu de base potentiel).
  const isExtension = game.parentGameId !== null;

  // Chargements conditionnels : chaque onglet ne paie que ce qu'il rend.
  // listGamesLinkable* liste TOUTE la collection pour peupler un dialog
  // de selection que la plupart des visites n'ouvrent jamais ; listPlays
  // ramene le journal complet, non borne.
  //
  // Toujours charge, car le hero et le bandeau en dependent quel que soit
  // l'onglet : les stats, le nom du dernier vainqueur, et l'aide (dont le
  // pitch s'affiche dans le hero).
  const needPlays = activeTab === "parties";
  const needLinkable = activeTab === "jeu";
  const needGuide = activeTab === "regles";
  const [
    playStats,
    playHistory,
    plays,
    linkableGames,
    playerAid,
    friendNames,
    rulesGuide,
  ] =
    await Promise.all([
      getGamePlayStats(id),
      // Le hero ne lit que playHistory[0] (dernier vainqueur) : inutile de
      // ramener 10 sessions hors de l'onglet qui les affiche.
      getGamePlayHistory(id, needPlays ? 10 : 1),
      // Tableaux vides hors de leur onglet : le panneau qui les consomme
      // n'est rendu que la, sous la meme condition activeTab.
      needPlays ? listPlays(id) : Promise.resolve([]),
      needLinkable
        ? isExtension
          ? listGamesLinkableAsParent(id)
          : listGamesLinkableAsExtension(id)
        : Promise.resolve([]),
      getPlayerAid(id),
      // Suggestions de « Prêter… » : inutiles si le jeu est déjà prêté.
      game.loans.length > 0 ? Promise.resolve([]) : listPlayerNames(),
      // Le guide (jusqu'à quelques centaines de Ko) n'est lu que dans
      // l'onglet qui affiche sa carte.
      needGuide ? getRulesGuide(id) : Promise.resolve(null),
    ]);
  const activeLoan = game.loans[0];

  const editAidHref = `/library/${id}/aid/edit`;
  // Une aide vidée (toutes sections vides) est traitée comme absente : on
  // ré-affiche le CTA d'ajout au lieu d'un bloc invisible sans lien d'édition.
  const [rulebooks, returnNote, videos] = await Promise.all([
    listRulebooks(id),
    getOpenReturnNote(id),
    listGameVideos(id),
  ]);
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
        backHref="/"
        backLabel="Retour à la ludothèque"
        deleteAction={deleteGameAction}
        redirectAfterDelete="/"
        toggleWishlistAction={toggleWishlistAction}
        linkableGames={linkableGames}
        linkExtensionAction={linkExtensionAction}
        unlinkExtensionAction={unlinkExtensionAction}
        tableModeHref={hasAid ? `/library/${id}/table` : null}
        editAidHref={editAidHref}
        pitch={hasAid ? (playerAid.aid.pitch ?? null) : null}
        activeTab={activeTab}
        pathname={pathname}
        searchParams={sp}
        notice={
          returnNote?.returnNote ? (
            <ReturnNote
              loanId={returnNote.id}
              note={returnNote.returnNote}
              context={`Revenu de chez ${returnNote.player.name}${
                returnNote.returnedAt
                  ? ` le ${formatFullDate(returnNote.returnedAt)}`
                  : ""
              }`}
              clearAction={clearReturnNoteAction}
            />
          ) : null
        }
        partControl={
          game.partedAt ? (
            <BringGameBackButton
              gameId={game.id}
              gameName={game.name}
              action={bringGameBackAction}
            />
          ) : activeLoan ? null : (
            // Un jeu prêté doit d'abord être rendu.
            <PartGameDialog
              gameId={game.id}
              gameName={game.name}
              hasExtensions={game.extensions.some((e) => !e.wishlist)}
              action={partGameAction}
            />
          )
        }
        loanControl={
          game.partedAt ? null : activeLoan ? (
            <ReturnLoanButton
              loanId={activeLoan.id}
              gameName={game.name}
              action={returnLoanAction}
              label="Marquer comme rendu"
            />
          ) : (
            <LendGameDialog
              gameId={game.id}
              gameName={game.name}
              friendNames={friendNames}
              action={lendGameAction}
            />
          )
        }
        guidePanel={
          <RulesGuideCard
            base={rulesGuide ? `/library/${id}/guide` : null}
            summary={
              rulesGuide
                ? {
                    fiches: rulesGuide.guide.fiches.length,
                    draft: rulesGuide.guide.statut !== "valide",
                    partial: incompleteCoverage(rulesGuide.guide).length > 0,
                  }
                : null
            }
            importHref={`/library/${id}/guide/importer`}
          />
        }
        videosPanel={
          <>
          {/* Le bot de règles : seulement si une clé est configurée. */}
          {isRulesBotConfigured() ? (
            <RulesBot
              gameId={game.id}
              gameName={game.name}
              rulebooks={rulebooks.map((b) => ({
                title: b.title,
                href: `/livrets/${b.id}`,
              }))}
              videoUrl={pickBotVideo(videos)?.url ?? null}
              addRulebookHref={editAidHref}
              usage={getBotUsage()}
              keepAction={keepBotAnswerAction}
            />
          ) : null}
          <RuleVideosManager
            gameId={game.id}
            gameName={game.name}
            videos={videos}
            addAction={addGameVideoAction}
            removeAction={removeGameVideoAction}
          />
          </>
        }
        aidPanel={
          // L'aide vit dans l'onglet « Règles ». Passée en
          // ReactNode : la wishlist n'en a pas, et GameDetailView n'a pas
          // à connaître getPlayerAid.
          hasAid || rulebooks.length > 0 ? (
            <div className="flex flex-col gap-4">
              {rulebooks.length > 0 ? (
                <RulebookLinks
                  rulebooks={rulebooks}
                  hrefFor={(bookId) => `/livrets/${bookId}`}
                  manageHref={hasAid ? undefined : editAidHref}
                />
              ) : null}
              {hasAid ? (
            <PlayerAidView
              aid={playerAid.aid}
              rulebook={
                rulebooks[0]
                  ? {
                      href: `/livrets/${rulebooks[0].id}`,
                      title: rulebooks[0].title,
                    }
                  : undefined
              }
              editHref={editAidHref}
              tableHref={`/library/${id}/table`}
              shareCode={playerAid.shareCode}
              regenerateShareAction={regenerateAidShareCodeAction.bind(null, id)}
              expert={expertMode}
              // Préserve ?onglet= : sinon basculer Débutant/Expert
              // renverrait sur le premier onglet.
              modeHrefs={{
                beginner: buildHref(pathname, sp, { aidMode: "debutant" }),
                expert: buildHref(pathname, sp, { aidMode: "expert" }),
              }}
              // La barre d'onglets occupe déjà le haut.
              stickyTop="top-14"
            />
              ) : null}
            </div>
          ) : null
        }
      />
    </div>
  );
}
