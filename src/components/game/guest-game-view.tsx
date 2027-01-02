// La fiche d'un jeu pour un visiteur sans compte : invité d'une soirée
// (/n/[shareCode]/jeux/[gameId]) ou ami à qui l'on a partagé la
// ludothèque (/l/[shareCode]/jeux/[gameId]). Même en-tête et même fiche
// étiquetée que côté propriétaire, en lecture seule.
//
// Ce que le visiteur ne voit pas, par construction : le type GuestGame n'a
// ni note perso, ni commentaire, ni prix d'achat, ni lieu de rangement, ni
// donnée de parties. D'où l'absence d'onglet « Nos parties » et d'action
// serveur dans tout l'arbre. L'autorisation (le lien) est vérifiée par la
// page appelante, avant de charger le jeu.

import Link from "next/link";
import { ViewTransition } from "react";
import { ArrowLeft, BookOpen, Puzzle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { GameDetailTabs } from "@/components/game/game-detail-tabs";
import { CoverFlight } from "@/components/game/cover-flight";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { GameStatsBand, GamePreparationFacts, GameCollectionFacts } from "@/components/game/game-stats-band";
import { WorkspaceGameIdentity, GameSimilarLinks } from "@/components/game/game-detail-hero";
import { WorkspaceGameOverview } from "@/components/game/game-tab-overview";
import { Mascot } from "@/components/shared/mascot";
import { buttonVariants } from "@/components/ui/button";
import styles from "./game-detail.module.css";
import { RuleVideoList, type RuleVideo } from "@/components/game/rule-videos";
import { TagBadge } from "@/components/game/tag-badge";
import { ExpandableText } from "@/components/shared/expandable-text";
import { RulebookLinks } from "@/components/rulebook/rulebook-links";
import { RulesGuideCard } from "@/components/rules-guide/rules-guide-card";
import {RulesQuarantineNotice} from "@/components/rules-guide/rules-quarantine-notice";
import { GUEST_TAB_KEYS, buildTabHref, type GameTabKey } from "@/lib/game-detail-tabs";
import { hasContextFilters } from "@/lib/rules-guide/context";
import { findSetupFiche } from "@/lib/rules-guide/navigation";
import { incompleteCoverage } from "@/lib/validation/rules-guide-values";
import { cn } from "@/lib/utils";
import type { RulesGuide } from "@/lib/validation/rules-guide";
import type { GuestGame, WorkspaceGameNote } from "@/server/games";
import { formatRating } from "@/lib/rating";

type Props = {
  game: GuestGame;
  workspace?: boolean;
  workspaceNote?: WorkspaceGameNote | null;
  /** Explicit R58 workspace routes, never inferred from an owner URL. */
  workspaceGriotteHref?: string;
  rulebooks: { id: string; title: string }[];
  videos: RuleVideo[];
  backHref: string;
  backLabel: string;
  /** Adresse d'un livret : elle dépend du lien qui ouvre la fiche. */
  rulebookHref: (bookId: string) => string;
  /**
   * Pages du guide des règles pour ce lien (soirée ou ludothèque partagée,
   * même autorisation que la fiche), ou null s'il n'y a pas de guide.
   */
  guideBase?: string | null;
  guide?: RulesGuide | null;
  protectedRules?:boolean;
  activeTab: GameTabKey;
  pathname: string;
  searchParams: Record<string, string | string[] | undefined>;
};

export function GuestGameView({
  game,
  workspace = false,
  workspaceNote,
  workspaceGriotteHref,
  rulebooks,
  videos,
  backHref,
  backLabel,
  rulebookHref,
  guideBase = null,
  guide = null,
  protectedRules=false,
  activeTab,
  pathname,
  searchParams: sp,
}: Props) {
  if (workspace) return <WorkspaceGameDetail game={game} workspaceNote={workspaceNote} workspaceGriotteHref={workspaceGriotteHref} protectedRules={protectedRules} guideBase={guideBase} guide={guide} videos={protectedRules ? [] : videos} backHref={backHref} backLabel={backLabel} activeTab={activeTab} pathname={pathname} searchParams={sp} />;
  const setupFiche = guide ? findSetupFiche(guide) : null;
  return (
    <div className="flex flex-col gap-4 py-3 lg:gap-5">
      <Link
        href={backHref}
        className="inline-flex min-h-11 w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        {backLabel}
      </Link>

      {/* Même en-tête que la fiche du propriétaire (game-detail-hero) :
          la boîte en grand dans son cadre de papier, le nom en capitales
          géantes. Sans menu d'actions, sans liens vers la bibliothèque
          (pages protégées). */}
      <section className="animate-fade-up flex items-start gap-3 sm:items-center sm:gap-6">
        <div className="w-28 shrink-0 sm:w-48">
          <div className="rounded-2xl border border-paper-edge bg-paper p-2 shadow-[0_4px_0_var(--paper-shadow)]">
            <div className="relative aspect-square overflow-hidden rounded-xl bg-paper-tint">
              {/* Arrivée en vol depuis la liste (CoverFlight). */}
              <CoverFlight gameId={game.id}>
                <div className="absolute inset-0">
                  {game.imageUrl ?? game.thumbnailUrl ? (
                    <GameImage
                      imageUrl={game.imageUrl}
                      thumbnailUrl={game.thumbnailUrl}
                      sizes="(min-width: 640px) 192px, 112px"
                      fit="contain"
                    />
                  ) : (
                    <GamePlaceholder name={game.name} className="size-full" />
                  )}
                </div>
              </CoverFlight>
            </div>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div className="space-y-1.5">
            <h1 className="font-heading text-2xl leading-tight font-extrabold break-words sm:text-4xl lg:text-5xl">{game.name}</h1>
            {game.publisher || game.designer ? (
              <p className="text-sm text-muted-foreground">
                {game.designer ? <>de {game.designer}</> : null}
                {game.designer && game.publisher ? " · " : null}
                {game.publisher ? <>{game.publisher}</> : null}
              </p>
            ) : null}
          </div>
          {game.parentGame ? (
            <Badge variant="extension">
              <Puzzle aria-hidden />
              Extension de {game.parentGame.name}
            </Badge>
          ) : null}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {game.types.map((t) => (
              <TagBadge key={t.id} tag={t} size="sm" />
            ))}
            {/* La fiche BGG est dans la fiche étiquetée, ligne « BoardGameGeek ». */}
          </div>
        </div>
      </section>

      {/* La fiche étiquetée, comme côté propriétaire, sans le rangement. */}
      <div className={cn("flex flex-col gap-4", guideBase && "lg:grid lg:grid-cols-2 lg:items-start")}>
        <GameStatsBand game={game} showStorage={false} />
        {protectedRules?<RulesQuarantineNotice/>:<RulesGuideCard
          base={guideBase}
          learningHref={guideBase && guide?.apprentissageV1 ? `${guideBase}/decouvrir` : undefined}
          summary={guide ? { fiches: guide.fiches.length, draft: guide.statut !== "valide", partial: incompleteCoverage(guide).length > 0 } : null}
          partySetup={guide ? hasContextFilters(guide) : false}
          setupHref={guideBase && setupFiche ? `${guideBase}/fiche/${setupFiche.id}` : null}
        />}
      </div>

      <GameDetailTabs
        tabs={GUEST_TAB_KEYS}
        active={activeTab}
        pathname={pathname}
        searchParams={sp}
        hasRulesBadge={protectedRules || guideBase != null || rulebooks.length > 0}
      />

      <div className="animate-fade-up flex flex-col gap-6">
        {activeTab === "jeu" ? (
          <>
            {workspace && (workspaceNote?.rating != null || workspaceNote?.comment) ? (
              <section className="space-y-2 rounded-xl border bg-card p-4" aria-label="Avis du propriétaire">
                <h2 className="font-heading text-xl font-bold">Avis du propriétaire</h2>
                {workspaceNote?.rating != null && <p className="font-semibold text-primary">Note : {formatRating(workspaceNote.rating)}</p>}
                {workspaceNote?.comment && <p className="text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{workspaceNote.comment}</p>}
              </section>
            ) : null}
            <section className="space-y-3">
              <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
                À propos
              </h2>
              <div className="rounded-xl bg-card shadow-xs p-5 text-sm leading-relaxed">
                {game.description ? (
                  <ExpandableText
                    text={game.description}
                    className="text-foreground"
                  />
                ) : (
                  <p className="italic text-muted-foreground">
                    Pas de description pour ce jeu.
                  </p>
                )}
              </div>
            </section>

            {game.extensions.length > 0 ? (
              <section className="space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
                  <Puzzle className="size-4" />
                  Extensions
                </h2>
                <ul className="flex flex-wrap gap-2">
                  {game.extensions.map((e) => (
                    <li key={e.id} className="rounded-full bg-card shadow-xs px-3 py-1 text-sm">
                      {workspace ? <Link href={`${backHref}/jeux/${e.id}`} prefetch={false} className="underline underline-offset-2">{e.name}</Link> : e.name}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        ) : null}

        {activeTab === "regles" ? (
          <>
            {/* Même ordre que la fiche du propriétaire (sans le bot, qui lui
                est réservé) : le livret, le guide, la vidéo. */}
            <RulebookLinks rulebooks={rulebooks} hrefFor={rulebookHref} prominent />

            <RuleVideoList videos={videos} />

            {videos.length === 0 && !guideBase && rulebooks.length === 0 ? (
              <p className="rounded-xl border border-dashed bg-muted/30 p-4 text-center text-sm italic text-muted-foreground">
                Pas encore de règles pour ce jeu.
              </p>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}

// Same Rayons hierarchy as the owner's GameDetailView, with only the
// workspace DTO and read-only children. The legacy library/night view above
// is deliberately unchanged and still has its original capabilities.
type WorkspaceDetailProps = Pick<Props, "game" | "workspaceNote" | "workspaceGriotteHref" | "protectedRules" | "guideBase" | "guide" | "videos" | "backHref" | "backLabel" | "activeTab" | "pathname" | "searchParams">;

function WorkspaceGameDetail({ game, workspaceNote, workspaceGriotteHref, protectedRules = false, guideBase, guide, videos, backHref, backLabel, activeTab, pathname, searchParams }: WorkspaceDetailProps) {
  const safeGuide = protectedRules ? null : guide ?? null;
  const safeBase = safeGuide ? guideBase : null;
  const hub = safeBase ? workspaceGriotteHref : undefined;
  const setup = safeGuide ? findSetupFiche(safeGuide) : null;
  const href = (tab: GameTabKey) => buildTabHref(pathname, searchParams, tab);
  const hasRules = protectedRules || Boolean(safeBase) || videos.length > 0;
  // No owner history, personal fields beyond workspaceNote, or server actions.
  return (
    <div className="flex flex-col gap-4 py-3 lg:gap-5 lg:py-5" data-workspace-game-detail>
      <section data-game-detail-hero aria-label="En bref" className="flex min-w-0 flex-col gap-3 sm:gap-4">
        <div className="relative flex min-w-0 items-center justify-between gap-3">
          <Link href={backHref} prefetch={false} className="inline-flex min-h-11 min-w-0 items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground">
            <ArrowLeft className="size-4 shrink-0" aria-hidden />{backLabel}
          </Link>
        </div>
        <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(0,min(36%,27rem))_minmax(0,1fr)] lg:gap-5">
          <WorkspaceGameIdentity game={game} />
          <div className={cn(styles.detailRight, "flex min-w-0 flex-col gap-3 lg:gap-4")}>
            <section data-detail-preparation aria-labelledby="detail-preparation-title" className={cn(styles.themedFacts, styles.ticket, "min-w-0 rounded-xl border bg-secondary p-3 sm:p-4 lg:p-5")}>
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-dashed border-border pb-2.5">
                <h2 id="detail-preparation-title" className={styles.ticketTitle}>Préparer la partie</h2>
                <Mascot state="chercher" size={38} plate />
              </div>
              <div className={styles.ticketBody}>
                <div className="min-w-0">
                  {protectedRules ? <RulesQuarantineNotice/> : safeBase && safeGuide ? (
                    <RulesGuideCard embedded base={safeBase}
                      summary={{ fiches: safeGuide.fiches.length, draft: safeGuide.statut !== "valide", partial: incompleteCoverage(safeGuide).length > 0 }}
                      learningHref={hub ? `${hub}?mode=apprendre` : safeGuide.apprentissageV1 ? `${safeBase}/decouvrir` : undefined}
                      consultationHref={hub ? `${hub}?mode=consulter` : undefined}
                      unifiedHref={hub}
                      partySetup={hasContextFilters(safeGuide)}
                      setupHref={setup ? `${safeBase}/fiche/${encodeURIComponent(setup.id)}` : null}
                      rulesHref={href("regles") + "#contenu-fiche"}
                    />
                  ) : (
                    <div className="space-y-2.5">
                      <p className="text-sm text-muted-foreground">{videos.length ? "Vidéo de règles disponible." : "Pas encore de guide ou de vidéo disponible pour ce jeu."}</p>
                      {videos.length > 0 && <Link href={href("regles") + "#contenu-fiche"} prefetch={false} className={cn(buttonVariants(), "min-h-11 w-full whitespace-normal text-center")}><BookOpen aria-hidden />Voir les règles</Link>}
                    </div>
                  )}
                </div>
                <div className={cn(styles.ticketFacts, "min-w-0 rounded-lg border bg-card p-3")} data-detail-timings>
                  <GamePreparationFacts game={game} />
                </div>
              </div>
            </section>
            <section aria-label="Avis de l’hôte" className={cn(styles.management, "grid min-w-0 gap-2.5 sm:grid-cols-2 lg:gap-3")}>
              <div data-detail-rating className={cn(styles.themedFacts, "min-w-0 space-y-3 rounded-xl border bg-card p-3 sm:col-span-2")}>
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Avis du propriétaire</p>
                  <p className="font-bold text-primary tabular-nums">{workspaceNote?.rating != null ? `Note : ${formatRating(workspaceNote.rating)}` : "Non noté"}</p>
                </div>
                <GameCollectionFacts game={game} />
              </div>
              <div className="min-w-0 sm:col-span-2"><GameSimilarLinks game={game} guestBase={backHref}/></div>
            </section>
          </div>
        </div>
      </section>
      <GameDetailTabs className="animate-arrive [animation-delay:240ms]" tabs={GUEST_TAB_KEYS} active={activeTab} pathname={pathname} searchParams={searchParams} hasRulesBadge={hasRules}/>
      <ViewTransition update={{ "tab-next":"tab-slide-next", "tab-prev":"tab-slide-prev", default:"none" }} default="none">
        <div id="contenu-fiche" className="animate-fade-up scroll-mt-20 flex min-w-0 flex-col gap-6">
          {activeTab === "jeu" && (
            <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <WorkspaceGameOverview game={game} comment={workspaceNote?.comment} />
              {game.extensions.length > 0 && (
                <section className="min-w-0 space-y-3 rounded-xl border bg-card p-4" aria-label="Extensions">
                  <h2 className="flex items-center gap-2 font-heading text-xl font-bold"><Puzzle className="size-5 text-primary" aria-hidden />Extensions</h2>
                  <ul className="grid gap-2">{game.extensions.map(e => <li key={e.id} className="min-w-0"><Link href={`${backHref}/jeux/${encodeURIComponent(e.id)}`} prefetch={false} className="flex min-h-11 min-w-0 items-center rounded-lg border px-3 py-2 font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring [overflow-wrap:anywhere]">{e.name}</Link></li>)}</ul>
                </section>
              )}
            </div>
          )}
          {activeTab === "regles" && (
            <>
              {protectedRules ? <RulesQuarantineNotice/> : <RuleVideoList videos={videos}/>}
              {!protectedRules && !safeBase && videos.length === 0 && <p className="rounded-xl border border-dashed bg-muted/30 p-4 text-center text-sm italic text-muted-foreground">Pas encore de règles disponibles pour ce jeu.</p>}
            </>
          )}
        </div>
      </ViewTransition>
    </div>
  );
}
