// Fiche d'un jeu pour les INVITÉS d'une soirée.
//
// Autorisée par le shareCode de la soirée : pas de compte, pas de nouveau
// secret à gérer. Un jeu qui n'est pas proposé à cette soirée renvoie 404
// — la règle est dans le `where` de getGameForGuest, pas dans un filtre
// d'affichage.
//
// Ce que l'invité ne voit pas, par construction : le type GuestGame n'a ni
// note perso, ni commentaire, ni prix d'achat, ni lieu de rangement, ni
// donnée de parties. D'où l'absence d'onglet « Nos parties » et d'action
// serveur dans tout l'arbre.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, ExternalLink, Puzzle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { GameDetailTabs } from "@/components/game/game-detail-tabs";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { GameStatsBand } from "@/components/game/game-stats-band";
import { TagBadge } from "@/components/game/tag-badge";
import { ExpandableText } from "@/components/shared/expandable-text";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { GUEST_TAB_KEYS, parseGameTab } from "@/lib/game-detail-tabs";
import { checkRateLimit } from "@/lib/rate-limit";
import { RateLimited } from "@/components/shared/rate-limited";
import { RulebookLinks } from "@/components/player-aid/rulebook-links";
import { listRulebooks } from "@/server/rulebooks";
import { getGameForGuest } from "@/server/games";
import { getNightForGuest } from "@/server/nights";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Fiche du jeu — Mon Petit Grenier",
};

type Props = {
  params: Promise<{ shareCode: string; gameId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function GuestGamePage({ params, searchParams }: Props) {
  const { shareCode, gameId } = await params;
  const sp = await searchParams;

  // Anti-hammering par shareCode + jeu, sans IP (RGPD) — donc quota
  // partagé par toute la tablée. Un dépassement n'est pas une absence :
  // on le dit au lieu de renvoyer « introuvable ».
  const rl = checkRateLimit(`jeu:${shareCode}:${gameId}`, {
    limit: 300,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return (
      <RateLimited
        retryAfterMs={rl.retryAfterMs}
        backHref={`/n/${shareCode}/jeux`}
        backLabel="Tous les jeux de la soirée"
      />
    );
  }

  const [night, game] = await Promise.all([
    getNightForGuest(shareCode),
    getGameForGuest(shareCode, gameId),
  ]);
  if (!night || !game) notFound();
  const rulebooks = await listRulebooks(game.id);

  const activeTab = parseGameTab(sp.onglet, GUEST_TAB_KEYS);
  const pathname = `/n/${shareCode}/jeux/${gameId}`;

  return (
    <div className="flex flex-col gap-6 py-2">
      <Link
        href={`/n/${shareCode}/jeux`}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Tous les jeux de la soirée
      </Link>

      {/* Même en-tête que la fiche du propriétaire (game-detail-hero) :
          la boîte en grand dans son cadre de papier, le nom en capitales
          géantes. Sans menu d'actions, sans liens vers la bibliothèque
          (pages protégées), sans badge wishlist. */}
      <section className="animate-fade-up flex flex-col gap-5 sm:flex-row sm:items-end sm:gap-8">
        <div className="w-64 max-w-full shrink-0 sm:w-72">
          <div className="rounded-2xl border border-paper-edge bg-paper p-2 shadow-[0_4px_0_var(--paper-shadow)]">
            <div className="relative aspect-square overflow-hidden rounded-xl bg-paper-tint">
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
            {game.bggId ? (
              <a
                href={`https://boardgamegeek.com/boardgame/${game.bggId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-input bg-background px-2.5 py-0.5 text-xs font-normal text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                BGG
                <ExternalLink className="size-3" />
              </a>
            ) : null}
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
        hasAid={game.aidShareCode != null}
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
            {game.rules ? (
              <section className="space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
                  <BookOpen className="size-4" />
                  Règles
                </h2>
                <div className="rounded-xl bg-card shadow-xs p-5">
                  <MarkdownContent value={game.rules} />
                </div>
              </section>
            ) : null}

            {/* L'aide complète vit sur sa page publique dédiée, qui gère
                déjà son mode table. On y renvoie plutôt que de la
                dupliquer — et l'invité n'a ainsi jamais accès aux
                contrôles d'édition ni au bouton de révocation du lien. */}
            {game.aidShareCode ? (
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

            {rulebooks.length > 0 ? (
              <RulebookLinks
                rulebooks={rulebooks}
                hrefFor={(bookId) => `/n/${shareCode}/livrets/${bookId}`}
              />
            ) : null}

            {!game.rules && !game.aidShareCode ? (
              <p className="rounded-xl border border-dashed bg-muted/30 p-4 text-center text-sm italic text-muted-foreground">
                Pas encore de règles ni d&apos;aide de jeu pour ce jeu.
              </p>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
