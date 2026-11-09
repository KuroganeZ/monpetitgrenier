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
import {
  ArrowLeft,
  Baby,
  BookOpen,
  Clock,
  ExternalLink,
  PenLine,
  Puzzle,
  Users,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { GameDetailTabs } from "@/components/game/game-detail-tabs";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { StatItem } from "@/components/game/game-stats-band";
import { TagBadge } from "@/components/game/tag-badge";
import { ExpandableText } from "@/components/shared/expandable-text";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { GUEST_TAB_KEYS, parseGameTab } from "@/lib/game-detail-tabs";
import { formatDuration, formatPlayersLong } from "@/lib/format-game";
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

/** Complexité en mots — mêmes bandes que le sélecteur « Ce soir ? ». */
function complexityLabel(c: number): string {
  if (c <= 2) return "Léger";
  if (c <= 3) return "Familial +";
  return "Expert";
}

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
  const duration = formatDuration(game.durationMin, game.durationMax);

  return (
    <div className="flex flex-col gap-6 py-2">
      <Link
        href={`/n/${shareCode}/jeux`}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Tous les jeux de la soirée
      </Link>

      {/* Hero — sans menu d'actions, sans liens vers la bibliothèque
          (pages protégées), sans badge wishlist. */}
      <section className="animate-fade-up relative -mx-4 overflow-hidden border-y bg-muted sm:mx-0 sm:rounded-2xl sm:border">
        {game.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={game.imageUrl}
            alt=""
            aria-hidden
            loading="lazy"
            className="absolute inset-0 size-full scale-110 object-cover opacity-40 blur-2xl"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-b from-background/30 via-background/70 to-background" />

        <div className="relative flex flex-col items-center gap-5 p-5 sm:flex-row sm:items-end sm:gap-8 sm:p-8">
          <div className="w-44 shrink-0 overflow-hidden rounded-xl bg-card shadow-lg sm:w-56">
            {game.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={game.imageUrl}
                alt={game.name}
                loading="lazy"
                className="aspect-[4/3] w-full object-cover"
              />
            ) : (
              <GamePlaceholder name={game.name} className="aspect-[4/3] w-full" />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-2.5 text-center sm:text-left">
            <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              {game.name}
            </h1>
            {game.parentGame ? (
              <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <Puzzle className="size-3.5" />
                Extension de{" "}
                <span className="font-medium text-foreground">
                  {game.parentGame.name}
                </span>
              </p>
            ) : null}
            {game.publisher || game.designer ? (
              <p className="text-sm text-muted-foreground">
                {game.designer ? <>par {game.designer}</> : null}
                {game.designer && game.publisher ? " · " : null}
                {game.publisher ? <>{game.publisher}</> : null}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1 sm:justify-start">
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
        </div>
      </section>

      {/* Stats de décision — hors onglets, comme côté propriétaire :
          « on est 5, ça rentre ? » se pose pendant qu'on lit les règles. */}
      <section className="animate-fade-up flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl bg-card shadow-xs px-5 py-4">
        <StatItem
          icon={<Users className="size-4 text-mustard-600" />}
          label="Joueurs"
          value={formatPlayersLong(game.minPlayers, game.maxPlayers)}
        />
        <StatItem
          icon={<Clock className="size-4 text-mustard-600" />}
          label="Durée"
          value={duration ?? "—"}
        />
        <StatItem
          icon={<PenLine className="size-4 text-mustard-600" />}
          label="Complexité"
          value={
            game.complexity != null ? (
              <span className="inline-flex items-center gap-1.5">
                {complexityLabel(game.complexity)}
                <ComplexityDots value={game.complexity} />
              </span>
            ) : (
              "—"
            )
          }
        />
        <StatItem
          icon={<Baby className="size-4 text-mustard-600" />}
          label="Âge"
          value={game.minAge != null ? `${game.minAge}+` : "—"}
        />
        {game.explainMinutes != null ? (
          <StatItem
            icon={<BookOpen className="size-4 text-mustard-600" />}
            label="Explication"
            value={`~${game.explainMinutes} min`}
          />
        ) : null}
      </section>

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
              <section className="flex flex-wrap items-center gap-4 rounded-xl border border-mustard-200 bg-gradient-to-br from-mustard-50 to-mustard-100/50 p-5 dark:border-mustard-900 dark:from-mustard-950 dark:to-mustard-950/40">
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
