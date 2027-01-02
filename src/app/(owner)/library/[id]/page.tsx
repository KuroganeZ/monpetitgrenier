// Fiche détaillée d'un jeu de la collection.

import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { getGameFocus } from "@/server/game-focus";
import { GameFocusControls } from "@/components/library/game-focus-controls";
import { GameDetailView } from "@/components/game/game-detail-view";
import { getRulesGuide } from "@/server/rules-guide";
import { griotteGameHref, unifiedGriotteEnabled } from "@/lib/griotte/unified-navigation";
import { RulesGuideCard } from "@/components/rules-guide/rules-guide-card";
import {rawRulesQuarantined} from "@/server/griotte-raw-quarantine";
import {OwnerQuarantineNotice} from "@/components/rules-guide/owner-quarantine-notice";
import { incompleteCoverage } from "@/lib/validation/rules-guide";
import { findSetupFiche } from "@/lib/rules-guide/navigation";
import {
  contextOptions,
  contextSummary,
  hasContextFilters,
  isContextActive,
  parseContext,
  PARTY_COOKIE,
} from "@/lib/rules-guide/context";
import { cookies } from "next/headers";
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
import { RulebookLinks } from "@/components/rulebook/rulebook-links";
import { listRulebooks } from "@/server/rulebooks";
import { listGameVideos } from "@/server/game-videos";
import { RuleVideosManager } from "@/components/game/rule-videos";
import { getOpenReturnNote } from "@/server/loans";
import { ReturnNote } from "@/components/game/return-note";
import { formatFullDate } from "@/lib/format-date";
import { libraryHref, parseLibraryFilters } from "@/lib/library-filters";
import { buildTabHref, parseGameTab } from "@/lib/game-detail-tabs";
import { RulesBot } from "@/components/game/rules-bot";
import { getBotUsage, isRulesBotConfigured } from "@/server/rules-bot";
import { pickBotVideo } from "@/lib/rules-bot";
import {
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
  returnLoanAction,
  unlinkExtensionAction,
} from "./actions";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";
import { ownerGameName } from "@/server/page-titles";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const name = await ownerGameName(id);
  return { title: pageTitle((name) ?? "Fiche du jeu") };
}

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LibraryGameDetailPage({
  params,
  searchParams,
}: Props) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const ownerId = session.user.id;
  const { id } = await params;
  const sp = await searchParams;
  // Reconstruire uniquement les paramètres de collection reconnus.
  const backHref = typeof sp.retour === "string"
    ? libraryHref(parseLibraryFilters(Object.fromEntries(new URLSearchParams(sp.retour))))
    : "/";
  const activeTab = parseGameTab(sp.onglet);
  const pathname = `/library/${id}`;
  const game = await getGameById(id);
  if (!game) notFound();
  if (game.journalKey) redirect(`/history?jeu=${id}`);

  // La liste des jeux candidats pour la liaison d'extension dépend du
  // statut du jeu courant (extension ou jeu de base potentiel).
  const isExtension = game.parentGameId !== null;

  // Chargements conditionnels : chaque onglet ne paie que ce qu'il rend.
  // listGamesLinkable* liste TOUTE la collection pour peupler un dialog
  // de selection que la plupart des visites n'ouvrent jamais ; listPlays
  // ramene le journal complet, non borne.
  //
  // Toujours charge, car le hero et le bandeau en dependent quel que soit
  // l'onglet : les stats et le nom du dernier vainqueur.
  const needPlays = activeTab === "parties";
  const needLinkable = activeTab === "jeu";
  const [
    playStats,
    playHistory,
    plays,
    linkableGames,
    friendNames,
    rulesGuide,
    focus,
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
      // Suggestions de « Prêter… » : inutiles si le jeu est déjà prêté.
      game.loans.length > 0 ? Promise.resolve([]) : listPlayerNames(),
      // Le guide sert à l'onglet « Règles » ET à l'encart « Prêt à jouer »
      // (sa fiche « mise en place ») : lu à chaque visite.
      getRulesGuide(id),
      game.partedAt ? Promise.resolve(null) : getGameFocus(ownerId, id),
    ]);
  const protectedRules=await rawRulesQuarantined(id);
  const unified=unifiedGriotteEnabled()&&!game.partedAt&&!protectedRules&&!!rulesGuide;
  const activeLoan = game.loans[0];

  // « Ma partie » sur la carte du guide : le réglage gardé pour ce jeu
  // (cookie à l'adresse de la fiche), en clair.
  const partyContext =
    rulesGuide && hasContextFilters(rulesGuide.guide)
      ? parseContext((await cookies()).get(PARTY_COOKIE)?.value, contextOptions(rulesGuide.guide))
      : null;
  const partySummary =
    rulesGuide && partyContext && isContextActive(partyContext)
      ? contextSummary(partyContext, contextOptions(rulesGuide.guide))
      : null;

  // Page des livrets PDF.
  const rulebooksHref = `/library/${id}/livrets`;
  const [rulebooks, returnNote, videos] = await Promise.all([
    listRulebooks(id),
    getOpenReturnNote(id),
    listGameVideos(id),
  ]);
  const setupFiche = rulesGuide ? findSetupFiche(rulesGuide.guide) : null;
  const firstVideo = videos[0] ?? null;

  return (
    <div className="flex flex-col gap-8">
      <GameDetailView
        game={game}
        playStats={playStats}
        playHistory={playHistory}
        plays={plays}
        logPlayAction={logPlayAction}
        deletePlayAction={deletePlayAction}
        backHref={backHref}
        backLabel="Retour à la ludothèque"
        deleteAction={deleteGameAction}
        redirectAfterDelete="/"
        focusControl={focus ? <GameFocusControls gameId={game.id} gameName={game.name} focus={focus} /> : null}
        linkableGames={linkableGames}
        linkExtensionAction={linkExtensionAction}
        unlinkExtensionAction={unlinkExtensionAction}
        readyToPlay={{
          setupHref: unified&&(rulesGuide?.guide.apprentissageV1||setupFiche)?griotteGameHref(id,"materiel"):setupFiche ? `/library/${id}/guide/fiche/${setupFiche.id}` : null,
          videoUrl: firstVideo?.url ?? null,
        }}
        rulesBadge={protectedRules || rulesGuide !== null || rulebooks.length > 0 || videos.length > 0}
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
              hasExtensions={game.extensions.length > 0}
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
        // Avec un guide, sa carte passe au-dessus des onglets ; sans guide,
        // la carte d'import reste dans l'onglet Règles.
        guideCard={
          rulesGuide ? (
            <RulesGuideCard
              base={`/library/${id}/guide`}
              learningHref={unified?griotteGameHref(id,"apprendre"):rulesGuide.guide.apprentissageV1 ? `/library/${id}/guide/decouvrir` : undefined}
              consultationHref={unified?griotteGameHref(id,"consulter"):undefined}
              unifiedHref={unified?griotteGameHref(id):undefined}
              summary={{
                fiches: rulesGuide.guide.fiches.length,
                draft: rulesGuide.guide.statut !== "valide",
                partial: incompleteCoverage(rulesGuide.guide).length > 0,
              }}
              partySetup={hasContextFilters(rulesGuide.guide)}
              partySummary={partySummary}
              setupHref={unified&&(rulesGuide.guide.apprentissageV1||setupFiche)?griotteGameHref(id,"materiel"):setupFiche ? `/library/${id}/guide/fiche/${setupFiche.id}` : null}
              embedded
              rulesHref={activeTab !== "regles" ? buildTabHref(pathname, sp, "regles") + "#contenu-fiche" : null}
            />
          ) : null
        }
        guidePanel={
          protectedRules ? <OwnerQuarantineNotice gameId={id}/> : rulesGuide ? null : (
            <RulesGuideCard base={null} importHref={`/library/${id}/guide/importer`} />
          )
        }
        botPanel={
          // Le bot de règles : seulement si une clé est configurée.
          !protectedRules && isRulesBotConfigured() ? (
            <RulesBot
              gameId={game.id}
              gameName={game.name}
              rulebooks={rulebooks.map((b) => ({
                title: b.title,
                href: `/livrets/${b.id}`,
              }))}
              videoUrl={pickBotVideo(videos)?.url ?? null}
              hasGuide={rulesGuide !== null}
              addRulebookHref={rulebooksHref}
              usage={getBotUsage()}
            />
          ) : null
        }
        rulebooksPanel={
          protectedRules ? null : <RulebookLinks
            rulebooks={rulebooks}
            hrefFor={(bookId) => `/livrets/${bookId}`}
            manageHref={rulebooksHref}
            prominent
          />
        }
        videosPanel={protectedRules ? null : 
          <RuleVideosManager
            gameId={game.id}
            gameName={game.name}
            videos={videos}
            addAction={addGameVideoAction}
            removeAction={removeGameVideoAction}
          />
        }
      />
    </div>
  );
}
