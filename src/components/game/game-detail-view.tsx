// Vue détaillée d'un jeu — partagée entre /library/[id] et /wishlist/[id].
//
// Orchestrateur : il assemble des sections extraites dans leurs propres
// fichiers (hero, menu d'actions, carte prêt-à-jouer, bandeau stats,
// panneau « Le jeu ») et laisse chacune porter son propre balisage.
//
// Découpage préparatoire aux onglets : les sections sont déjà isolées,
// mais la page reste rendue d'un seul tenant — le DOM est identique à
// l'avant-refonte. Le branchement des onglets vient ensuite.
//
// La fiche est identique pour un jeu en collection ou en wishlist. Seuls
// changent le lien de retour et la destination après suppression — passés
// en prop par la page hôte.

import Link from "next/link";
import { ViewTransition } from "react";
import { ArrowLeft, BookOpen, Coins, Dices } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { HOUSE_RULES_ENABLED } from "@/lib/features";
import {
  type DeleteGameAction,
} from "@/components/game/delete-game-dialog";
import {
  ExtensionsSection,
  type LinkExtensionAction,
  type LinkableGame,
  type UnlinkExtensionAction,
} from "@/components/game/extensions-section";
import { GameDetailActionsMenu } from "@/components/game/game-detail-actions-menu";
import { GameDetailHero } from "@/components/game/game-detail-hero";
import { GamePlayHistory } from "@/components/game/game-play-history";
import { GameReadyToPlayCard } from "@/components/game/game-ready-to-play-card";
import { GameStatsBand, StatItem } from "@/components/game/game-stats-band";
import { PriceSearchLinks } from "@/components/game/price-search-links";
import { GameTabOverview } from "@/components/game/game-tab-overview";
import { GameDetailTabs } from "@/components/game/game-detail-tabs";
import {
  ToggleWishlistButton,
  type ToggleWishlistAction,
} from "@/components/game/toggle-wishlist-button";
import {
  WishSettingsDialog,
  type WishSettingsAction,
} from "@/components/lists/wish-settings-dialog";
import { formatFullDate, formatRelativeTime } from "@/lib/format-date";
import { computeCostPerPlay } from "@/lib/format-game";
import {
  GAME_TAB_KEYS,
  buildTabHref,
  type GameTabKey,
} from "@/lib/game-detail-tabs";
import type {
  DeletePlayAction,
  LogPlayAction,
} from "@/components/game/game-play-controls";
import type {
  GamePlaySession,
  GamePlayStats,
  GameWithNote,
} from "@/server/games";
import type { PlayEntry } from "@/server/plays";

type Props = {
  game: GameWithNote;
  /**
   * Stats agrégées sur les parties (total, moyenne note, dernière partie).
   * `playStats.totalPlayed` sert aussi pour la ligne mémoire du hero.
   */
  playStats: GamePlayStats;
  /** Historique chronologique inverse des parties de soirée (≤10 entrées) —
   *  sert à enrichir le journal (gagnant, note, scores). */
  playHistory: GamePlaySession[];
  /** Journal complet des parties (soirée + hors soirée), source Play. */
  plays: PlayEntry[];
  /** Enregistre une partie hors soirée depuis la fiche. */
  logPlayAction: LogPlayAction;
  /** Supprime une partie hors soirée du journal. */
  deletePlayAction: DeletePlayAction;
  /** Lien de retour ("Retour à la bibliothèque" / "Retour à la wishlist"). */
  backHref: string;
  backLabel: string;
  /** Action de suppression — délégué à la page hôte. */
  deleteAction: DeleteGameAction;
  /**
   * Destination après suppression. /library pour la bibliothèque,
   * /wishlist pour la wishlist.
   */
  redirectAfterDelete: string;
  /**
   * Action de bascule wishlist ↔ collection. Le bouton correspondant est
   * dans le menu « ⋯ ».
   */
  toggleWishlistAction: ToggleWishlistAction;
  /**
   * Jeux candidats pour la liaison d'extension : selon que le jeu courant
   * est lui-même une extension ou non, ces candidats sont soit des jeux
   * de base potentiels, soit des extensions potentielles. Filtré côté
   * serveur (cf. listGamesLinkableAsExtension / AsParent).
   */
  linkableGames: LinkableGame[];
  linkExtensionAction: LinkExtensionAction;
  unlinkExtensionAction: UnlinkExtensionAction;
  /**
   * Encart « Prêt à jouer ? » : la fiche « mise en place » du guide des
   * règles et/ou la vidéo de règles. null (ou les deux absents) = pas
   * d'encart.
   */
  readyToPlay?: { setupHref: string | null; videoUrl: string | null } | null;
  /**
   * La carte du guide des règles, quand le jeu en a un : elle passe au-dessus
   * des onglets, et « Prêt à jouer ? » descend en tête de l'onglet Règles.
   * Sans guide, « Prêt à jouer ? » reste au-dessus des onglets et la carte
   * d'import est dans l'onglet (guidePanel).
   */
  guideCard?: React.ReactNode;
  /** Pitch de l'aide de jeu — affiché en exergue sous le titre. */
  pitch?: string | null;
  /** Onglet actif, lu depuis ?onglet= par la page hôte. */
  activeTab: GameTabKey;
  /** Chemin courant, pour construire les liens d'onglet. */
  pathname: string;
  /** searchParams courants, préservés dans les liens d'onglet. */
  searchParams: Record<string, string | string[] | undefined>;
  /**
   * Aide de jeu complète, rendue dans l'onglet « Règles ».
   * Passée en ReactNode par la page hôte (pattern d'interleaving) pour
   * ne pas importer getPlayerAid ici — la wishlist n'en a pas.
   */
  aidPanel?: React.ReactNode;
  /**
   * Onglet « Règles », dans l'ordre d'affichage : une question au bot, les
   * livrets PDF, le guide des règles, (les règles maison), les vidéos,
   * puis l'aide de jeu si elle est active. Chaque bloc est fourni par la
   * page hôte (pattern d'interleaving).
   */
  botPanel?: React.ReactNode;
  /** Pastille sur l'onglet « Règles » : un guide ou un livret existe. */
  rulesBadge?: boolean;
  rulebooksPanel?: React.ReactNode;
  guidePanel?: React.ReactNode;
  videosPanel?: React.ReactNode;
  /** « Prêter… » ou « Rendu » pour le menu ⋯ (fiche d'un jeu possédé). */
  loanControl?: React.ReactNode;
  partControl?: React.ReactNode;
  /** Un message à lire avant le reste (note de retour de prêt). */
  notice?: React.ReactNode;
  /** « Priorité et prix », à côté de « Je l'ai ! » (fiche wishlist). */
  wishSettingsAction?: WishSettingsAction;
};

export function GameDetailView({
  game,
  playStats,
  playHistory,
  plays,
  logPlayAction,
  deletePlayAction,
  backHref,
  backLabel,
  deleteAction,
  redirectAfterDelete,
  toggleWishlistAction,
  linkableGames,
  linkExtensionAction,
  unlinkExtensionAction,
  readyToPlay = null,
  guideCard = null,
  pitch = null,
  activeTab,
  pathname,
  searchParams,
  aidPanel = null,
  botPanel = null,
  rulesBadge = false,
  rulebooksPanel = null,
  guidePanel = null,
  videosPanel = null,
  loanControl,
  partControl,
  notice,
  wishSettingsAction,
}: Props) {
  const lastWinner = playHistory[0]?.winner?.name ?? null;
  const lastPlayedAgo = formatRelativeTime(playStats.lastPlayedAt);

  // Coût par partie : prix perso / parties du journal (Play, donc soirée
  // ET hors soirée — c'est ce qui le rend juste depuis S1).
  const costPerPlay = computeCostPerPlay(
    game.personalNote?.priceCents ?? null,
    playStats.totalPlayed,
  );

  const href = (tab: GameTabKey) => buildTabHref(pathname, searchParams, tab);

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <Link
        href={backHref}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        {backLabel}
      </Link>

      <GameDetailHero
        game={game}
        pitch={pitch}
        totalPlayed={playStats.totalPlayed}
        lastPlayedAgo={lastPlayedAgo}
        lastWinner={lastWinner}
        historyHref={href("parties")}
        primaryActions={
          // Le geste attendu selon le statut : on note une partie d'un jeu
          // qu'on possède, on fait entrer dans la collection un jeu désiré.
          // Le Mode table reste dans la carte « Prêt à jouer ? » juste
          // dessous, pour ne pas l'afficher deux fois.
          game.wishlist ? (
            <>
              <ToggleWishlistButton
                gameId={game.id}
                isWishlist
                action={toggleWishlistAction}
                prominent
              />
              {wishSettingsAction ? (
                <WishSettingsDialog
                  gameId={game.id}
                  gameName={game.name}
                  priority={game.personalNote?.wishPriority ?? null}
                  priceCents={game.personalNote?.priceCents ?? null}
                  action={wishSettingsAction}
                  trigger="button"
                />
              ) : null}
            </>
          ) : (
            <Link
              href={`/parties/nouvelle?jeu=${game.id}`}
              className={buttonVariants()}
            >
              <Dices />
              Noter une partie
            </Link>
          )
        }
        actionsSlot={
          <GameDetailActionsMenu
            gameId={game.id}
            bggId={game.bggId}
            gameName={game.name}
            isWishlist={game.wishlist}
            isParted={game.partedAt != null}
            toggleWishlistAction={toggleWishlistAction}
            deleteAction={deleteAction}
            redirectAfterDelete={redirectAfterDelete}
            loanControl={loanControl}
            partControl={partControl}
          />
        }
      />

      {game.partedAt ? (
        <p className="rounded-xl border bg-card p-3 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">
            Parti le {formatFullDate(game.partedAt)}.
          </span>{" "}
          Il n&apos;est plus dans ta ludothèque, ses parties restent.
        </p>
      ) : null}

      {notice}

      {/* La fiche d'abord : « on est 5, ça rentre ? » est la première
          question qu'on vient poser ici. */}
      <div className="animate-arrive [animation-delay:320ms]">
        <GameStatsBand game={game} />
      </div>

      {/* Liste d'envies : où l'acheter au meilleur prix. */}
      {game.wishlist ? (
        <PriceSearchLinks
          gameName={game.name}
          spottedPriceCents={game.personalNote?.priceCents ?? null}
        />
      ) : null}

      {/* Avec un guide, c'est lui qu'on vient chercher ici ; sinon, le
          raccourci vers la mise en place (ou la vidéo). */}
      {guideCard ? (
        <div className="animate-arrive [animation-delay:440ms]">{guideCard}</div>
      ) : readyToPlay ? (
        <GameReadyToPlayCard
          explainMinutes={game.explainMinutes}
          setupHref={readyToPlay.setupHref}
          videoUrl={readyToPlay.videoUrl}
          rulesHref={href("regles")}
        />
      ) : null}

      {/* Fin de la cascade d'arrivée (classe posée sur la barre elle-même :
          un div autour casserait son « sticky »). Pas de délai sur le
          panneau dessous : il se rejoue à chaque changement d'onglet. */}
      <GameDetailTabs
        className="animate-arrive [animation-delay:560ms]"
        tabs={GAME_TAB_KEYS}
        active={activeTab}
        pathname={pathname}
        searchParams={searchParams}
        playCount={playStats.totalPlayed}
        hasAid={rulesBadge}
      />

      {/* Panneau actif. Pas de `key` : forcer le remount rejouerait
          l'animation d'entrée des composants clients et réinitialiserait
          l'état déplié de « Lire la suite ».
          Pas d'animation-delay non plus — avec `fill-mode: both`, un délai
          maintient le contenu à opacity 0 pendant toute sa durée, ce qui
          se traduirait par un lag visible à chaque clic d'onglet.
          Au changement d'onglet, le panneau glisse dans le sens de
          l'onglet choisi (types posés par GameDetailTabs). */}
      <ViewTransition
        update={{ "tab-next": "tab-slide-next", "tab-prev": "tab-slide-prev", default: "none" }}
        default="none"
      >
      <div className="animate-fade-up flex flex-col gap-6">
        {activeTab === "jeu" ? (
          <>
            <GameTabOverview game={game} />
            <ExtensionsSection
              gameId={game.id}
              parentGame={game.parentGame}
              isOwned={!game.wishlist}
              extensions={game.extensions.map((e) => ({
                id: e.id,
                name: e.name,
                imageUrl: e.imageUrl,
                thumbnailUrl: e.thumbnailUrl,
                wishlist: e.wishlist,
              }))}
              linkableGames={linkableGames}
              linkAction={linkExtensionAction}
              unlinkAction={unlinkExtensionAction}
            />
          </>
        ) : null}

        {activeTab === "regles" ? (
          <>
            {/* Le guide est au-dessus des onglets : « Prêt à jouer ? » ouvre
                l'onglet, sans lien « Toutes les règles » (on y est). */}
            {guideCard && readyToPlay ? (
              <GameReadyToPlayCard
                explainMinutes={game.explainMinutes}
                setupHref={readyToPlay.setupHref}
                videoUrl={readyToPlay.videoUrl}
                rulesHref={null}
              />
            ) : null}
            {/* Puis « j'ai une question » avant « je veux tout apprendre » :
                le bot, le livret, le guide (sans guide : son import), puis
                la vidéo. */}
            {botPanel}
            {rulebooksPanel}
            {guidePanel}
            {/* Règles maison : masquées pour l'instant (lib/features) ; le
                bot continue de les lire. */}
            {HOUSE_RULES_ENABLED && game.rules ? (
              <section className="space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
                  <BookOpen className="size-4" />
                  Règles maison
                </h2>
                <div className="rounded-xl bg-card shadow-xs p-5">
                  <MarkdownContent value={game.rules} />
                </div>
              </section>
            ) : null}
            {videosPanel}
            {aidPanel}
            {/* Onglet toujours présent même sans contenu : sa position ne
                doit pas bouger d'un jeu à l'autre (fiche wishlist). */}
            {!(HOUSE_RULES_ENABLED && game.rules) && !aidPanel && !guidePanel && !guideCard && !videosPanel && !rulebooksPanel ? (
              <p className="rounded-xl border border-dashed bg-muted/30 p-4 text-center text-sm italic text-muted-foreground">
                Pas encore de règles pour ce jeu.
              </p>
            ) : null}
          </>
        ) : null}

        {activeTab === "parties" ? (
          <>
            <GamePlayHistory
              gameId={game.id}
              stats={playStats}
              history={playHistory}
              plays={plays}
              canLog={!game.wishlist}
              playedBefore={game.playedBefore}
              logPlayAction={logPlayAction}
              deletePlayAction={deletePlayAction}
            />
            {/* Coût par partie : une stat d'USAGE, pas une caractéristique
                du jeu — sa place est auprès des parties qui la font
                varier. Bénéfice de bord : elle ne peut pas fuiter dans la
                vue invité, qui n'a pas cet onglet. */}
            {costPerPlay.kind !== "none" ? (
              <section className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl bg-card shadow-xs px-5 py-4">
                <StatItem
                  icon={<Coins className="size-4 text-mustard-600" />}
                  label="Coût par partie"
                  value={
                    costPerPlay.kind === "value" ? (
                      <span className="inline-flex items-baseline gap-1.5">
                        {costPerPlay.perPlay}
                        <span className="text-xs font-normal text-muted-foreground">
                          ({costPerPlay.price} / {costPerPlay.playCount} partie
                          {costPerPlay.playCount > 1 ? "s" : ""})
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-baseline gap-1.5">
                        {costPerPlay.price}
                        <span className="text-xs font-normal text-muted-foreground">
                          {game.playedBefore
                            ? "(parties d'avant le journal non comptées)"
                            : "(jamais joué — à sortir !)"}
                        </span>
                      </span>
                    )
                  }
                />
              </section>
            ) : null}
          </>
        ) : null}
      </div>
      </ViewTransition>
    </div>
  );
}
