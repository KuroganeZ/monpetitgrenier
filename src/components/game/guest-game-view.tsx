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
import { ArrowLeft, BookOpen, Puzzle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { GameDetailTabs } from "@/components/game/game-detail-tabs";
import { CoverFlight } from "@/components/game/cover-flight";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { GameStatsBand } from "@/components/game/game-stats-band";
import { RuleVideoList, type RuleVideo } from "@/components/game/rule-videos";
import { TagBadge } from "@/components/game/tag-badge";
import { ExpandableText } from "@/components/shared/expandable-text";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { RulebookLinks } from "@/components/player-aid/rulebook-links";
import { RulesGuideCard } from "@/components/rules-guide/rules-guide-card";
import { HOUSE_RULES_ENABLED, PLAYER_AID_ENABLED } from "@/lib/features";
import { GUEST_TAB_KEYS, type GameTabKey } from "@/lib/game-detail-tabs";
import type { GuestGame } from "@/server/games";

type Props = {
  game: GuestGame;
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
  activeTab: GameTabKey;
  pathname: string;
  searchParams: Record<string, string | string[] | undefined>;
};

export function GuestGameView({
  game,
  rulebooks,
  videos,
  backHref,
  backLabel,
  rulebookHref,
  guideBase = null,
  activeTab,
  pathname,
  searchParams: sp,
}: Props) {
  // Aide de jeu masquée (lib/features) : ni carte, ni pastille.
  const showAid = PLAYER_AID_ENABLED && game.aidShareCode != null;
  return (
    <div className="flex flex-col gap-6 py-2">
      <Link
        href={backHref}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        {backLabel}
      </Link>

      {/* Même en-tête que la fiche du propriétaire (game-detail-hero) :
          la boîte en grand dans son cadre de papier, le nom en capitales
          géantes. Sans menu d'actions, sans liens vers la bibliothèque
          (pages protégées), sans badge wishlist. */}
      <section className="animate-fade-up flex flex-col gap-5 sm:flex-row sm:items-end sm:gap-8">
        <div className="w-64 max-w-full shrink-0 sm:w-72">
          <div className="rounded-2xl border border-paper-edge bg-paper p-2 shadow-[0_4px_0_var(--paper-shadow)]">
            <div className="relative aspect-square overflow-hidden rounded-xl bg-paper-tint">
              {/* Arrivée en vol depuis la liste (CoverFlight). */}
              <CoverFlight gameId={game.id}>
                <div className="absolute inset-0">
                  {game.imageUrl ?? game.thumbnailUrl ? (
                    <GameImage
                      imageUrl={game.imageUrl}
                      thumbnailUrl={game.thumbnailUrl}
                      sizes="(min-width: 640px) 288px, 256px"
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
            <h1 className="text-display">{game.name}</h1>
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
      <GameStatsBand game={game} showStorage={false} />

      <GameDetailTabs
        tabs={GUEST_TAB_KEYS}
        active={activeTab}
        pathname={pathname}
        searchParams={sp}
        hasAid={showAid || guideBase != null || rulebooks.length > 0}
      />

      <div className="animate-fade-up flex flex-col gap-6">
        {activeTab === "jeu" ? (
          <>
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
                    <li
                      key={e.id}
                      className="rounded-full bg-card shadow-xs px-3 py-1 text-sm"
                    >
                      {e.name}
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
                est réservé) : le livret, le guide, (les règles maison,
                masquées pour l'instant), la vidéo. */}
            <RulebookLinks rulebooks={rulebooks} hrefFor={rulebookHref} prominent />

            <RulesGuideCard base={guideBase} />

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

            <RuleVideoList videos={videos} />

            {/* L'aide complète vit sur sa page publique dédiée, qui gère
                déjà son mode table. On y renvoie plutôt que de la
                dupliquer — et l'invité n'a ainsi jamais accès aux
                contrôles d'édition ni au bouton de révocation du lien. */}
            {showAid ? (
              <section className="flex flex-wrap items-center gap-4 rounded-xl border border-mustard-200 bg-gradient-to-br from-mustard-50 to-mustard-100/50 p-5 dark:border-mustard-300/35 dark:from-mustard-300/15 dark:to-mustard-300/5">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-mustard-600 text-white shadow-sm">
                  <BookOpen className="size-5" />
                </span>
                <div className="min-w-40 flex-1">
                  <p className="font-semibold">Aide de jeu disponible</p>
                  <p className="text-sm text-muted-foreground">
                    Mise en place, tour de jeu, actions, décompte — prêt pour
                    la table.
                  </p>
                </div>
                <Link
                  href={`/aide/${game.aidShareCode}`}
                  className={buttonVariants({ size: "default" })}
                >
                  <BookOpen />
                  Ouvrir l&apos;aide
                </Link>
              </section>
            ) : null}

            {!(HOUSE_RULES_ENABLED && game.rules) && !showAid && videos.length === 0 && !guideBase && rulebooks.length === 0 ? (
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
