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
import { LiveDraftBanner, type DraftGame } from "@/components/play/live-draft-banner";
import { PlayGameList, type PickGame } from "@/components/play/play-game-list";
import { getGameById, listGames } from "@/server/games";
import { getBestScores, getGameRecord, getPlayerPicks, suggestPlayersForGame } from "@/server/players";
import { getPlayAggregates } from "@/server/plays";
import { formatDuration, formatPlayers } from "@/lib/format-game";
import { parsePlayMode, pickRecentGames, type PlayMode } from "@/lib/play-picker";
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
            <p className="mb-1 text-xs font-bold tracking-wider text-muted-foreground uppercase">Résultat de partie · hors collection</p>
            <h1 className="text-title wrap-anywhere">{title}</h1>
          </header>
          <FinishedPlayForm key={title} gameId="" gameName={title} outside
            initialDirection="HIGHEST" suggestedNames={[]} picks={await getPlayerPicks("")}
            record={null} action={logFinishedPlayAction} />
        </div>
      );
    }
    return (
      <div className="mx-auto max-w-3xl space-y-5 py-4">
        <Link href="/parties/nouvelle" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden />Nouvelle partie</Link>
        <form action="/parties/nouvelle" method="get" className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
          <input type="hidden" name="hors" value="1" />
          <h1 className="text-title">Jeu hors collection</h1>
          <p>Chez des amis, au club ou en festival, garde la partie dans ton journal sans ajouter la boîte à ta ludothèque.</p>
          <label className="block">Nom du jeu
            <input name="titre" required pattern=".*\S.*" maxLength={150} list="journal-titres" placeholder="Ex. Eclipse"
              className="mt-2 block h-12 w-full min-w-0 rounded-lg border border-field bg-card px-3" />
          </label>
          <datalist id="journal-titres">{titles.map(t => <option key={t.id} value={t.name} />)}</datalist>
          <button type="submit" className="min-h-11 rounded-lg bg-primary px-5 font-semibold text-primary-foreground">Continuer</button>
        </form>
        {titles.length > 0 && <section>
          <h2 className="mb-3 font-heading text-xl font-bold">Déjà joués hors collection</h2>
          <div className="flex flex-wrap gap-2">{titles.map(t =>
            <Link key={t.id} href={`/parties/nouvelle?jeu=${t.id}`} className="inline-flex min-h-11 max-w-full items-center rounded-lg border bg-card px-4 py-2 wrap-anywhere hover:bg-accent">{t.name}</Link>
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
          <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">Résultat de partie</p>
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
    <Link href="/parties/nouvelle?hors=1" className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-primary underline-offset-4 hover:underline">
      <Dices className="size-5 shrink-0 text-primary" aria-hidden />
      <span>Jeu hors collection</span>
    </Link>
  );

  if (owned.length === 0) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-6 py-2">
        <Link href="/jouer" className="inline-flex min-h-11 w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden />Jouer</Link>
        <h1 className="text-title">Choisir un jeu</h1>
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
    <div className="mx-auto flex min-w-0 max-w-3xl flex-col gap-5 py-2">
      <Link href="/jouer" className="inline-flex min-h-11 w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden />Jouer</Link>
      <header className="space-y-1">
        <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">Nouvelle partie</p>
        <h1 className="text-title">Choisir un jeu</h1>
        <p className="text-sm text-muted-foreground">
          {mode === "direct" ? "Compter au fil de la partie." : "Enregistrer une partie déjà terminée."}
        </p>
      </header>

      <LiveDraftBanner games={draftGames} />

      <nav aria-label="Comment compter la partie" className="grid min-w-0 grid-cols-2 gap-1 rounded-xl border bg-ticket p-1">
        <ModeDoor
          mode="direct"
          current={mode}
          icon={Timer}
          title="Compter en direct"
        />
        <ModeDoor
          mode="fini"
          current={mode}
          icon={ClipboardCheck}
          title="C'est déjà fini"
        />
      </nav>
      {outsideLink}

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
        <PlayGameList games={pickGames} recent={recent.map(g => ({ id: g.id, name: g.name, imageUrl: g.imageUrl, thumbnailUrl: g.thumbnailUrl }))} mode={mode} initialQuery={query} />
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
}: {
  mode: PlayMode;
  current: PlayMode;
  icon: LucideIcon;
  title: string;
}) {
  const selected = mode === current;
  return (
    <Link
      href={`/parties/nouvelle?mode=${mode}`}
      replace
      scroll={false}
      aria-current={selected ? "true" : undefined}
      className={cn(
        "flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-lg border px-2 py-2 text-center text-sm font-bold focus-visible:outline-offset-2",
        selected
          ? "border-field bg-card text-foreground"
          : "border-transparent text-muted-foreground hover:bg-card/70 hover:text-foreground"
      )}
    >
      <Icon className={cn("size-4 shrink-0 max-[360px]:hidden", selected && "text-primary")} aria-hidden />
      <span className="min-w-0 wrap-anywhere">{title}</span>
      {selected && <Check className="size-4 shrink-0 text-primary max-[360px]:hidden" aria-hidden />}
    </Link>
  );
}
