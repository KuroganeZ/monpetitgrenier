// Vue détaillée d'un jeu (/library/[id]).
//
// Orchestrateur : il assemble des sections extraites dans leurs propres
// fichiers (hero, menu d'actions, carte prêt-à-jouer, bandeau stats,
// panneau « Le jeu ») et laisse chacune porter son propre balisage.
//
// Rayons : identité autonome, ticket de préparation et gestion personnelle
// au-dessus des onglets. L'ordre du DOM privilégie les règles sur mobile.

import Link from "next/link";
import { ViewTransition } from "react";
import { ArrowLeft, BookOpen, Coins, Dices, Play } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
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
import { GameDetailHero, GameSimilarLinks } from "@/components/game/game-detail-hero";
import { GamePlayHistory } from "@/components/game/game-play-history";
import { GameCollectionFacts, GamePreparationFacts, StatItem } from "@/components/game/game-stats-band";
import { GameTabOverview } from "@/components/game/game-tab-overview";
import { LibraryBackLink } from "@/components/library/library-back-link";
import { GameRatingInput } from "@/components/game/game-rating-input";
import { Mascot } from "@/components/shared/mascot";
import styles from "./game-detail.module.css";
import { GameDetailTabs } from "@/components/game/game-detail-tabs";
import { formatFullDate, formatRelativeTime } from "@/lib/format-date";
import { computeCostPerPlay } from "@/lib/format-game";
import { cn } from "@/lib/utils";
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
  /** Lien de retour vers la ludothèque. */
  backHref: string;
  backLabel: string;
  /** Action de suppression — délégué à la page hôte. */
  deleteAction: DeleteGameAction;
  /** Destination après suppression. */
  redirectAfterDelete: string;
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
   * Sources de préparation : fiche « mise en place » du guide et/ou
   * vidéo. Le guide gère déjà ses raccourcis ; en son absence, seule
   * une vidéo effectivement renseignée peut devenir le raccourci direct.
   */
  readyToPlay?: { setupHref: string | null; videoUrl: string | null } | null;
  /**
   * Liens de lecture et de préparation, intégrés dans le ticket.
   * Sans guide, le ticket annonce les seules sources présentes et
   * l'import reste dans l'onglet Règles (guidePanel).
   */
  guideCard?: React.ReactNode;
  /** Onglet actif, lu depuis ?onglet= par la page hôte. */
  activeTab: GameTabKey;
  /** Chemin courant, pour construire les liens d'onglet. */
  pathname: string;
  /** searchParams courants, préservés dans les liens d'onglet. */
  searchParams: Record<string, string | string[] | undefined>;
  /**
   * Onglet « Règles », dans l'ordre d'affichage : une question au bot, les
   * livrets PDF, le guide des règles, les vidéos.
   * Chaque bloc est fourni par la page hôte (pattern d'interleaving).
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
  /** Sélection personnelle à court terme, propriétaire uniquement. */
  focusControl?: React.ReactNode;
  /** Un message à lire avant le reste (note de retour de prêt). */
  notice?: React.ReactNode;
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
  linkableGames,
  linkExtensionAction,
  unlinkExtensionAction,
  readyToPlay = null,
  guideCard = null,
  activeTab,
  pathname,
  searchParams,
  botPanel = null,
  rulesBadge = false,
  rulebooksPanel = null,
  guidePanel = null,
  videosPanel = null,
  loanControl,
  partControl,
  focusControl,
  notice,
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
    <div className="flex flex-col gap-4 py-3 lg:gap-5 lg:py-5">
      <section data-game-detail-hero aria-label="En bref" className="flex min-w-0 flex-col gap-3 sm:gap-4">
        <div className="relative flex min-w-0 items-center justify-between gap-3">
          <LibraryBackLink
            href={backHref}
            className="inline-flex min-h-11 min-w-0 items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft className="size-4 shrink-0" aria-hidden />
            {backLabel}
          </LibraryBackLink>
          <GameDetailActionsMenu
            // Un prêt rendu ou une séparation réussie change ses actions.
            // Fermer l'ancien menu après ce changement : il ne doit pas
            // recouvrir la note de retour qui apparaît juste en dessous.
            closeToken={`${game.id}:${game.loans[0]?.id ?? "free"}:${game.partedAt ? "parted" : "owned"}`}
            gameId={game.id}
            bggId={game.bggId}
            gameName={game.name}
            deleteAction={deleteAction}
            redirectAfterDelete={redirectAfterDelete}
            loanControl={loanControl}
            partControl={partControl}
          />
        </div>

        {game.partedAt ? (
          <p className="rounded-xl border bg-card p-3 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">
              Parti le {formatFullDate(game.partedAt)}.
            </span>{" "}
            Il n&apos;est plus dans ta ludothèque, ses parties restent.
          </p>
        ) : null}
        {notice}

        <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(0,min(36%,27rem))_minmax(0,1fr)] lg:gap-5">
          <GameDetailHero
            game={game}
            totalPlayed={playStats.totalPlayed}
            lastPlayedAgo={lastPlayedAgo}
            lastWinner={lastWinner}
            historyHref={href("parties")}
          />

          {/* Le ticket précède les actions de gestion dans le DOM : à table,
              sur un petit écran ou au clavier, le guide reste prioritaire. */}
          <div className={cn(styles.detailRight, "flex min-w-0 flex-col gap-3 lg:gap-4")}>
            <section data-detail-preparation aria-labelledby="detail-preparation-title" className={cn(styles.themedFacts, styles.ticket, "min-w-0 rounded-xl border bg-secondary p-3 sm:p-4 lg:p-5")}>
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-dashed border-border pb-2.5">
                <h2 id="detail-preparation-title" className={styles.ticketTitle}>Préparer la partie</h2>
                <Mascot state="chercher" size={38} plate />
              </div>

              <div className={styles.ticketBody}>
                <div className="min-w-0">
                  {guideCard ? guideCard : (
                    <div className="space-y-2.5">
                      <p className="text-sm text-muted-foreground">
                        {readyToPlay?.videoUrl ? "Vidéo de règles disponible." : rulesBadge ? "Livret de règles disponible." : "Pas encore de guide, de livret ou de vidéo pour ce jeu."}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {readyToPlay?.videoUrl ? (
                          <a href={readyToPlay.videoUrl} target="_blank" rel="noreferrer" className={cn(buttonVariants(), "min-h-11 flex-1 whitespace-normal")}>
                            <Play aria-hidden /> Voir la vidéo
                          </a>
                        ) : null}
                        <Link
                          href={href("regles") + "#contenu-fiche"}
                          className={cn(buttonVariants({ variant: readyToPlay?.videoUrl ? "outline" : "default" }), "min-h-11 flex-1 whitespace-normal text-center")}
                        >
                          <BookOpen aria-hidden />
                          {rulesBadge ? "Préparer la partie" : "Ajouter les règles"}
                        </Link>
                      </div>
                    </div>
                  )}

                </div>
                <div className={cn(styles.ticketFacts, "min-w-0 rounded-lg border bg-card p-3")} data-detail-timings>
                  <GamePreparationFacts game={game} />
                </div>
              </div>
            </section>

            <section aria-label="Ma collection" className={cn(styles.management, "grid min-w-0 gap-2.5 sm:grid-cols-2 lg:gap-3")}>
              {focusControl && (
                <div data-detail-selection className="min-w-0 self-start sm:col-start-2 sm:row-start-1 [&_[data-focus-trigger]]:w-full">
                  {focusControl}
                </div>
              )}
              <div data-detail-rating className={cn(styles.themedFacts, "min-w-0 space-y-3 rounded-xl border bg-card p-3 sm:col-start-1 sm:row-start-1", !focusControl && "sm:col-span-2")}>
                <GameRatingInput key={game.id} gameId={game.id} rating={game.personalNote?.rating ?? null} compact />
                <GameCollectionFacts game={game} />
              </div>
              <Link
                href={`/parties/nouvelle?jeu=${game.id}`}
                data-detail-record
                className={cn(buttonVariants({ variant: "outline" }), "h-auto min-h-11 w-full min-w-0 justify-center whitespace-normal text-center sm:col-span-2")}
              >
                <Dices aria-hidden />
                Noter une partie
              </Link>
              <div className="min-w-0 sm:col-span-2">
                <GameSimilarLinks game={game} />
              </div>
            </section>
          </div>
        </div>
      </section>

      {/* Fin de la cascade d'arrivée (classe posée sur la barre elle-même :
          un div autour casserait son « sticky »). Pas de délai sur le
          panneau dessous : il se rejoue à chaque changement d'onglet. */}
      <GameDetailTabs
        className="animate-arrive [animation-delay:240ms]"
        tabs={GAME_TAB_KEYS}
        active={activeTab}
        pathname={pathname}
        searchParams={searchParams}
        playCount={playStats.totalPlayed}
        hasRulesBadge={rulesBadge}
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
      <div id="contenu-fiche" className="animate-fade-up scroll-mt-20 flex min-w-0 flex-col gap-6">
        {activeTab === "jeu" ? (
          <>
            <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <GameTabOverview game={game} />
            <ExtensionsSection
              gameId={game.id}
              parentGame={game.parentGame}
              extensions={game.extensions.map((e) => ({
                id: e.id,
                name: e.name,
                imageUrl: e.imageUrl,
                thumbnailUrl: e.thumbnailUrl,
              }))}
              linkableGames={linkableGames}
              linkAction={linkExtensionAction}
              unlinkAction={unlinkExtensionAction}
            />
            </div>
          </>
        ) : null}

        {activeTab === "regles" ? (
          <>
            {/* Puis « j'ai une question » avant « je veux tout apprendre » :
                le bot, le livret, le guide (sans guide : son import), puis
                la vidéo. */}
            {botPanel}
            {rulebooksPanel}
            {guidePanel}
            {videosPanel}
            {/* Onglet toujours présent même sans contenu : sa position ne
                doit pas bouger d'un jeu à l'autre. */}
            {!guidePanel && !guideCard && !videosPanel && !rulebooksPanel ? (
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
