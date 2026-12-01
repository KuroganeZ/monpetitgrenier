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

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Dices, Plus, Search, Timer } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { FinishedPlayForm } from "@/components/play/finished-play-form";
import { getGameById, listGames } from "@/server/games";
import { getGameRecord, getPlayerPicks, suggestPlayersForGame } from "@/server/players";
import { formatPlayers } from "@/lib/format-game";
import { logFinishedPlayAction } from "./actions";
import { getRulesGuide } from "@/server/rules-guide";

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
  const gameId = first(sp.jeu);
  const query = (first(sp.q) ?? "").trim();

  // ─── Étape 2 : la feuille de score ────────────────────────────────────
  if (gameId) {
    const game = await getGameById(gameId);
    if (!game) notFound();
    if (game.wishlist) {
      return (
        <div className="flex flex-col gap-4 py-2">
          <Link
            href="/parties/nouvelle"
            className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Choisir un autre jeu
          </Link>
          <EmptyState
            icon={Dices}
            title="Ce jeu est dans ta wishlist"
            description="Tu ne l'as pas encore — difficile d'y avoir joué. Déplace-le dans ta collection d'abord."
          />
        </div>
      );
    }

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
            C&apos;est déjà fini — dis-moi juste qui a joué et combien.
          </p>
        </header>

        <FinishedPlayForm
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

  // ─── Étape 1 : quel jeu ? ─────────────────────────────────────────────
  const games = await listGames();
  const owned = games.filter((g) => !g.wishlist);
  const q = query.toLowerCase();
  const shown = q
    ? owned.filter((g) => g.name.toLowerCase().includes(q))
    : owned;

  return (
    <div className="flex flex-col gap-6 py-2">
      <header className="space-y-1">
        <h1 className="text-title">Une partie</h1>
        <p className="text-sm text-muted-foreground">
          À quoi avez-vous joué&nbsp;? Touche un jeu pour saisir une partie
          terminée, ou compte les points en direct.
        </p>
      </header>

      {/* Formulaire GET : filtre dans l'URL, zéro JavaScript, bouton
          Précédent fonctionnel — même approche que « Ce soir ? ». */}
      <form method="GET" className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="q"
            defaultValue={query}
            placeholder="Chercher un jeu"
            aria-label="Chercher un jeu"
            className="h-11 pl-9"
          />
        </div>
        <button
          type="submit"
          className={buttonVariants({ variant: "outline" }) + " min-h-11"}
        >
          Filtrer
        </button>
      </form>

      {shown.length === 0 ? (
        <EmptyState
          icon={Dices}
          title={q ? "Aucun jeu à ce nom" : "Ta collection est vide"}
          description={
            q
              ? "Essaie avec moins de lettres."
              : "Ajoute un jeu à ta collection pour pouvoir enregistrer une partie."
          }
          action={
            // Pas de bouton quand c'est la recherche qui ne trouve rien :
            // le geste utile est de corriger le texte, juste au-dessus.
            q ? undefined : (
              <Link href="/library/new" className={buttonVariants()}>
                <Plus />
                Ajouter un jeu
              </Link>
            )
          }
        />
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl bg-card shadow-xs">
          {shown.map((game) => (
            <li key={game.id} className="flex items-center">
              {/* Deux chemins sur une seule ligne, plutot qu'une feuille a
                  deux portes qui ajouterait un ecran au cas le plus
                  frequent. Toucher la ligne = « c'est deja fini ». */}
              <Link
                href={`/parties/nouvelle?jeu=${game.id}`}
                className="flex min-h-16 flex-1 items-center gap-3 p-3 transition active:bg-muted/50"
              >
                {game.thumbnailUrl ?? game.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={game.thumbnailUrl ?? game.imageUrl ?? ""}
                    alt=""
                    loading="lazy"
                    className="size-12 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <Dices className="size-5 text-muted-foreground" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{game.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {formatPlayers(game.minPlayers, game.maxPlayers)}
                  </span>
                </span>
              </Link>
              <Link
                href={`/parties/en-cours?jeu=${game.id}`}
                aria-label={`Compter les points en direct pour ${game.name}`}
                className="mr-2 flex size-11 shrink-0 items-center justify-center rounded-lg border text-muted-foreground transition active:bg-muted"
              >
                <Timer className="size-5" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
