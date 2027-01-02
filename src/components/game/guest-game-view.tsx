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
import { ArrowLeft, Puzzle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { GameDetailTabs } from "@/components/game/game-detail-tabs";
import { CoverFlight } from "@/components/game/cover-flight";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { GameStatsBand } from "@/components/game/game-stats-band";
import { RuleVideoList, type RuleVideo } from "@/components/game/rule-videos";
import { TagBadge } from "@/components/game/tag-badge";
import { ExpandableText } from "@/components/shared/expandable-text";
import { RulebookLinks } from "@/components/rulebook/rulebook-links";
import { RulesGuideCard } from "@/components/rules-guide/rules-guide-card";
import {RulesQuarantineNotice} from "@/components/rules-guide/rules-quarantine-notice";
import { GUEST_TAB_KEYS, type GameTabKey } from "@/lib/game-detail-tabs";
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
