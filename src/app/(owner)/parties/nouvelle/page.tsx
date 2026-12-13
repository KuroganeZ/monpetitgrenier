// « C'est déjà fini » — enregistrer une partie terminée.
//
// Deux états dans une seule page, pilotés par l'URL (?jeu=) comme le
// reste de l'app : choisir le jeu, puis saisir. Pas de state global, et
// le bouton Précédent du navigateur revient au choix du jeu.
//
// C'est la destination du bouton central de la barre du bas. Jusqu'ici
// « J'y ai joué » vivait dans le troisième onglet d'une fiche jeu qu'il
// fallait d'abord trouver : six surfaces lisaient le journal, une seule
// l'écrivait, au bout de six interactions.
//
// L'étape 1 (sans ?jeu=) est l'écran « Une partie » :
//   - la partie en direct laissée en plan, à reprendre en un toucher
//     (LiveDraftBanner, lue dans le navigateur) ;
//   - deux grandes portes, « Compter en direct » et « C'est déjà fini ».
//     Le mode vit dans l'URL (?mode=, « direct » par défaut) : le compteur
//     était jusqu'ici une petite icône au bout de chaque ligne, que
//     personne ne voyait. Chaque ligne garde un accès à l'autre mode ;
//   - les six jeux joués en dernier, en grandes boîtes : c'est presque
//     toujours l'un d'eux ;
//   - toute la collection, filtrée pendant la frappe (PlayGameList), avec
//     ses repères : joueurs, durée, guide avec feuille de score, record.
// Quatre lectures groupées pour toute la page, aucune par jeu.

import Link from "next/link";
import { journalTitles } from "@/server/history";
import { journalKey } from "@/lib/play-journal";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, ClipboardCheck, Dices, Plus, Timer } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { FinishedPlayForm } from "@/components/play/finished-play-form";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { LiveDraftBanner, type DraftGame } from "@/components/play/live-draft-banner";
import { PlayGameList, type PickGame } from "@/components/play/play-game-list";
import { getGameById, listGames } from "@/server/games";
import { getBestScores, getGameRecord, getPlayerPicks, suggestPlayersForGame } from "@/server/players";
import { getPlayAggregates } from "@/server/plays";
import { formatDuration, formatPlayers } from "@/lib/format-game";
import { parsePlayMode, pickRecentGames, playHref, type PlayMode } from "@/lib/play-picker";
import { cn } from "@/lib/utils";
import { logFinishedPlayAction } from "./actions";
import { getRulesGuide, listGameIdsWithScoreSheet } from "@/server/rules-guide";

export const metadata = {
  title: "Une partie — Mon Petit Grenier",
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export default async function NewPlayPage({ searchParams }: Props) {
  const sp = await searchParams;
  const outside = first(sp.hors) === "1";
  const title = outside ? first(sp.titre)?.trim().replace(/\s+/gu, " ") : undefined;
  const titles = outside ? await journalTitles() : [];
  const previous = title && titles.find(t => t.journalKey === journalKey(title));
  const gameId = previous ? previous.id : first(sp.jeu);
  if (outside && !gameId) {
    if (title && title.length <= 150) {
      return (
        <div className="space-y-5 py-5">
          <Link href="/parties/nouvelle?hors=1" className="inline-flex min-h-11 items-center gap-2"><ArrowLeft />Changer de jeu</Link>
          <header>
            <p className="text-sm font-semibold text-muted-foreground">Hors collection</p>
            <h1 className="text-title wrap-anywhere">{title}</h1>
          </header>
          <FinishedPlayForm key={title} gameId="" gameName={title} outside
            initialDirection="HIGHEST" suggestedNames={[]} picks={await getPlayerPicks("")}
            record={null} action={logFinishedPlayAction} />
        </div>
      );
    }
    return (
      <div className="space-y-5 py-4">
        <Link href="/parties/nouvelle" className="inline-flex min-h-11 items-center gap-2"><ArrowLeft />Nouvelle partie</Link>
        <form action="/parties/nouvelle" method="get" className="space-y-4 rounded-3xl bg-[#123d35] p-5 text-[#fff9ed] motion-safe:animate-in motion-safe:fade-in">
          <input type="hidden" name="hors" value="1" />
          <h1 className="font-serif text-3xl">Jeu hors collection</h1>
          <p>Chez des amis, au club ou en festival, garde la partie dans ton journal sans ajouter la boîte à ta ludothèque.</p>
          <label className="block">Nom du jeu
            <input name="titre" required pattern=".*\S.*" maxLength={150} list="journal-titres" placeholder="Ex. Eclipse"
              className="mt-2 block h-12 w-full rounded-xl bg-[#fff9ed] px-3 text-[#123d35]" />
          </label>
          <datalist id="journal-titres">{titles.map(t => <option key={t.id} value={t.name} />)}</datalist>
          <button type="submit" className="min-h-11 rounded-xl bg-[#ffcd83] px-5 font-semibold text-[#123d35]">Continuer</button>
        </form>
        {titles.length > 0 && <section>
          <h2 className="mb-3 font-heading text-xl font-bold">Déjà joués hors collection</h2>
          <div className="flex flex-wrap gap-2">{titles.map(t =>
            <Link key={t.id} href={`/parties/nouvelle?jeu=${t.id}`} className="rounded-full border bg-card px-4 py-3 hover:bg-accent">{t.name}</Link>
          )}</div>
        </section>}
      </div>
    );
  }
  const query = (first(sp.q) ?? "").trim();

  // ─── Étape 2 : la feuille de score ────────────────────────────────────
  if (gameId) {
    const game = await getGameById(gameId);
    if (!game) notFound();
    const [suggested, picks, record, stored] = await Promise.all([
      suggestPlayersForGame(gameId),
      getPlayerPicks(gameId),
      getGameRecord(gameId, game.scoreDirection),
      // Le décompte du guide, pour la feuille de score.
      getRulesGuide(gameId),
    ]);

    return (
      <div className="flex flex-col gap-6 py-2">
        <Link
          href="/parties/nouvelle"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Changer de jeu
        </Link>

        <header className="space-y-1">
          <h1 className="text-title">{game.name}</h1>
          <p className="text-sm text-muted-foreground">
            {game.journalKey ? "Hors collection · Cette partie restera dans le journal." : "C’est déjà fini — dis-moi juste qui a joué et combien."}
          </p>
        </header>

        <FinishedPlayForm
          key={game.id}
          outside={!!game.journalKey}
          gameId={game.id}
          gameName={game.name}
          initialDirection={game.scoreDirection}
          suggestedNames={suggested.map((p) => p.name)}
          picks={picks}
          record={
            record ? { playerName: record.playerName, score: record.score } : null
          }
          action={logFinishedPlayAction}
          scoreSheet={stored?.guide.jeu.decompte ?? null}
        />
      </div>
    );
  }

  // ─── Étape 1 : comment, et quel jeu ? ─────────────────────────────────
  const mode = parsePlayMode(first(sp.mode));
  const [owned, lastPlayed, guideIds, records] = await Promise.all([
    listGames(),
    getPlayAggregates(),
    listGameIdsWithScoreSheet(),
    getBestScores(),
  ]);

  const outsideLink = (
    <Link href="/parties/nouvelle?hors=1" className="flex items-center gap-3 rounded-2xl bg-[#123d35] p-4 text-[#fff9ed] motion-safe:transition-transform motion-safe:active:scale-[.99]">
      <Dices className="size-6 shrink-0 text-[#ffcd83]" aria-hidden />
      <span><strong>Jeu hors collection</strong><span className="block text-sm">Note une partie chez des amis sans ajouter le jeu.</span></span>
    </Link>
  );

  if (owned.length === 0) {
    return (
      <div className="flex flex-col gap-6 py-2">
        <h1 className="text-title">Une partie</h1>
        {outsideLink}
        <EmptyState
          icon={Dices}
          title="Ta collection est vide"
          description="Tu peux déjà noter une partie hors collection."
          action={
            <Link href="/library/new" className={buttonVariants()}>
              <Plus />
              Ajouter un jeu
            </Link>
          }
        />
      </div>
    );
  }

  const recent = pickRecentGames(owned, lastPlayed);
  const pickGames: PickGame[] = owned.map((g) => ({
    id: g.id,
    name: g.name,
    imageUrl: g.imageUrl,
    thumbnailUrl: g.thumbnailUrl,
    players: `${formatPlayers(g.minPlayers, g.maxPlayers)} joueur${g.maxPlayers > 1 ? "s" : ""}`,
    duration: formatDuration(g.durationMin, g.durationMax),
    hasGuide: guideIds.has(g.id),
    record: records.get(g.id) ?? null,
  }));
  // Le brouillon d'une partie en direct ne connaît que l'id du jeu.
  const draftGames: Record<string, DraftGame> = Object.fromEntries(
    owned.map((g) => [
      g.id,
      { name: g.name, imageUrl: g.imageUrl, thumbnailUrl: g.thumbnailUrl },
    ]),
  );

  return (
    <div className="flex flex-col gap-6 py-2">
      <header className="space-y-1">
        <h1 className="text-title">Une partie</h1>
        <p className="text-sm text-muted-foreground">
          Comment on compte&nbsp;? Choisis, puis touche le jeu.
        </p>
      </header>

      <LiveDraftBanner games={draftGames} />

      <nav aria-label="Comment compter la partie" className="grid grid-cols-2 gap-3">
        <ModeDoor
          mode="direct"
          current={mode}
          icon={Timer}
          title="Compter en direct"
          hint="Le téléphone sur la table, les points au fil du jeu."
          iconClassName="bg-vermillon-600 text-white"
        />
        <ModeDoor
          mode="fini"
          current={mode}
          icon={ClipboardCheck}
          title="C'est déjà fini"
          hint="Qui a joué, et les scores de la fin."
          iconClassName="bg-sapin-700 text-white"
        />
      </nav>
      {outsideLink}

      {recent.length > 0 ? (
        <section aria-labelledby="recents" className="space-y-3">
          <h2 id="recents" className="font-heading text-xl font-bold">
            Joués récemment
          </h2>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {recent.map((g) => (
              <li key={g.id}>
                <Link
                  href={playHref(mode, g.id)}
                  className="group block h-full rounded-xl outline-offset-4"
                >
                  <span className="flex h-full flex-col gap-1.5 rounded-xl border border-paper-edge bg-paper p-1.5 pb-2 text-paper-foreground shadow-[0_3px_0_var(--paper-shadow)] transition-[translate,box-shadow] duration-150 ease-glide group-active:translate-y-[3px] group-active:shadow-none motion-reduce:transform-none">
                    <span className="relative block aspect-square overflow-hidden rounded-lg bg-paper-tint">
                      {g.thumbnailUrl ?? g.imageUrl ? (
                        <GameImage
                          imageUrl={g.imageUrl}
                          thumbnailUrl={g.thumbnailUrl}
                          sizes="(min-width: 640px) 120px, 33vw"
                        />
                      ) : (
                        <GamePlaceholder name={g.name} size="sm" className="size-full" />
                      )}
                    </span>
                    <span className="line-clamp-2 px-0.5 text-xs leading-tight font-semibold">
                      {g.name}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="collection" className="space-y-3">
        <div className="space-y-0.5">
          <h2 id="collection" className="font-heading text-xl font-bold">
            Toute la collection
          </h2>
          <p className="text-sm text-muted-foreground">
            {mode === "direct"
              ? "Touche un jeu pour compter les points en direct."
              : "Touche un jeu pour saisir une partie terminée."}
          </p>
        </div>
        <PlayGameList games={pickGames} mode={mode} initialQuery={query} />
      </section>
    </div>
  );
}

/**
 * Une des deux portes. Un lien, pas un bouton : le mode est dans l'URL, le
 * bouton Précédent et un lien partagé le retrouvent. `replace` : changer
 * de porte n'ajoute pas une page à l'historique.
 */
function ModeDoor({
  mode,
  current,
  icon: Icon,
  title,
  hint,
  iconClassName,
}: {
  mode: PlayMode;
  current: PlayMode;
  icon: LucideIcon;
  title: string;
  hint: string;
  iconClassName: string;
}) {
  const selected = mode === current;
  return (
    <Link
      href={`/parties/nouvelle?mode=${mode}`}
      replace
      scroll={false}
      aria-current={selected ? "true" : undefined}
      className="group block rounded-2xl outline-offset-4"
    >
      <span
        className={cn(
          "relative flex h-full flex-col gap-2 rounded-2xl border-2 p-3 text-paper-foreground transition-[translate,box-shadow] duration-150 ease-glide motion-reduce:transform-none",
          selected
            ? "border-paper-foreground bg-mustard-200 shadow-[0_4px_0_var(--paper-shadow)]"
            : "border-paper-edge bg-paper shadow-[0_3px_0_var(--paper-shadow)] group-active:translate-y-[3px] group-active:shadow-none",
        )}
      >
        <span
          className={cn(
            "flex size-11 items-center justify-center rounded-full",
            iconClassName,
          )}
        >
          <Icon className="size-6" aria-hidden />
        </span>
        <span className="font-heading text-lg leading-tight font-extrabold">{title}</span>
        <span className="text-[13px] leading-snug">{hint}</span>
        {selected ? (
          <span className="absolute top-2.5 right-2.5 flex size-6 items-center justify-center rounded-full bg-paper-foreground text-paper">
            <Check className="size-4" aria-hidden />
            <span className="sr-only">Choisi</span>
          </span>
        ) : null}
      </span>
    </Link>
  );
}
