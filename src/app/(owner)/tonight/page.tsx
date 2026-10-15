// « Ce soir ? » — moteur de décision hors soirée. Répond à LA question du
// produit : on est N, on a X minutes, on veut du léger/expert — on sort quoi ?
//
// Server Component pur : le formulaire est un GET natif, les critères vivent
// dans l'URL (partageable, back-button friendly), le classement est fait par
// lib/tonight (pur, testé). Zéro JavaScript client.

import type { Metadata } from "next";
import Link from "next/link";
import {
  Clock,
  SearchX,
  Sparkles,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDuration, formatPlayers } from "@/lib/format-game";
import {
  explainPick,
  pickTonight,
  type Envie,
  type Mood,
  type PickReason,
  type TonightGame,
} from "@/lib/tonight";
import { listGames } from "@/server/games";
import { getPlayAggregates, getTypicalPlayersCount } from "@/server/plays";
import { getRecommendationContext } from "@/server/recommendation-context";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Ce soir ? — Mon Petit Grenier",
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const TIMES = [
  { value: "30", label: "30 min" },
  { value: "60", label: "1 h" },
  { value: "90", label: "1 h 30" },
  { value: "120", label: "2 h +" },
  { value: "", label: "Peu importe" },
];
const MOODS: { value: Mood; label: string }[] = [
  { value: "leger", label: "Léger" },
  { value: "moyen", label: "Moyen" },
  { value: "expert", label: "Expert" },
  { value: "tous", label: "Peu importe" },
];
const ENVIES: { value: Envie; label: string }[] = [
  { value: "nouveaute", label: "Découverte" },
  { value: "sur", label: "Valeur sûre" },
  { value: "tous", label: "Peu importe" },
];

/** Couleur du badge selon la nature de la raison (cf. explainPick). */
const REASON_STYLES: Record<PickReason["kind"], string> = {
  decouverte:
    "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  amortir: "bg-mustard-100 text-mustard-900 dark:bg-mustard-950 dark:text-mustard-200",
  dormant: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  recent: "bg-muted text-muted-foreground",
  "valeur-sure":
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
};

function first(v: string | string[] | undefined): string {
  return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
}

export default async function TonightPage({ searchParams }: Props) {
  const sp = await searchParams;

  const playersRaw = Number.parseInt(first(sp.players), 10);
  const players =
    Number.isFinite(playersRaw) && playersRaw >= 1 && playersRaw <= 20
      ? playersRaw
      : null;
  const timeRaw = Number.parseInt(first(sp.time), 10);
  const maxMinutes = Number.isFinite(timeRaw) && timeRaw > 0 ? timeRaw : null;
  const moodRaw = first(sp.mood);
  const mood: Mood = (MOODS.some((m) => m.value === moodRaw) ? moodRaw : "tous") as Mood;
  const envieRaw = first(sp.envie);
  const envie: Envie = (ENVIES.some((e) => e.value === envieRaw) ? envieRaw : "tous") as Envie;

  // Résultats seulement quand le nb de joueurs est posé (seul critère
  // obligatoire — les autres ont un défaut « peu importe »).
  let results: (TonightGame & { imageUrl: string | null })[] | null = null;
  if (players != null) {
    const [games, context, stats] = await Promise.all([
      listGames({ wishlist: false }),
      getRecommendationContext(),
      getPlayAggregates(),
    ]);
    const pool = games.map((g) => {
      const agg = stats.get(g.id);
      return {
        id: g.id,
        name: g.name,
        minPlayers: g.minPlayers,
        maxPlayers: g.maxPlayers,
        complexity: g.complexity,
        durationMin: g.durationMin,
        durationMax: g.durationMax,
        neverPlayed: !context.playedAtLeastOnceIds.has(g.id),
        isRecentlyPlayed: context.recentlyPlayedGameIds.has(g.id),
        // Enrichissements qui nourrissent la RAISON affichée (explainPick).
        lastPlayedAt: agg?.lastPlayedAt ?? null,
        playCount: agg?.playCount ?? 0,
        priceCents: g.personalNote?.priceCents ?? null,
        imageUrl: g.imageUrl,
      };
    });
    const imageById = new Map(pool.map((g) => [g.id, g.imageUrl]));
    results = pickTonight(pool, { players, maxMinutes, mood, envie }).map(
      (g) => ({ ...g, imageUrl: imageById.get(g.id) ?? null }),
    );
  }

  // Pré-remplissage : la config habituelle, déduite du journal (le nombre
  // de joueurs le plus fréquent). Pré-coche la chip SANS lancer la
  // recherche — les résultats n'apparaissent qu'après soumission.
  const typicalPlayers = players == null ? await getTypicalPlayersCount() : null;
  const checkedPlayers = players ?? typicalPlayers;

  const top3 = results?.slice(0, 3) ?? [];
  const rest = results?.slice(3, 9) ?? [];

  return (
    <div className="flex flex-col gap-8 py-4 lg:py-6">
      <div>
        <h1 className="flex items-center gap-2 text-title font-semibold tracking-tight">
          <Sparkles className="size-7 text-mustard-600" />
          Ce soir ?
        </h1>
        <p className="mt-1 text-muted-foreground">
          Dis-moi le contexte, je te dis quoi sortir de ta collection.
        </p>
      </div>

      {/* Critères — form GET natif, chips radio stylées. */}
      <form
        method="GET"
        className="flex flex-col gap-5 rounded-xl bg-card shadow-xs p-4 sm:p-5"
      >
        <div className="space-y-2">
          <label htmlFor="players" className="text-sm font-medium">
            Vous êtes combien ?
          </label>
          <div className="flex flex-wrap gap-2">
            {[2, 3, 4, 5, 6].map((n) => (
              <ChipRadio
                key={n}
                name="players"
                value={String(n)}
                label={String(n)}
                checked={checkedPlayers === n}
              />
            ))}
            <ChipRadio
              name="players"
              value="7"
              label="7 +"
              checked={checkedPlayers != null && checkedPlayers >= 7}
            />
          </div>
          {typicalPlayers != null ? (
            <p className="text-xs text-muted-foreground">
              D&apos;habitude vous êtes {typicalPlayers} — pré-sélectionné.
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <span className="text-sm font-medium">Temps devant vous</span>
          <div className="flex flex-wrap gap-2">
            {TIMES.map((t) => (
              <ChipRadio
                key={t.value}
                name="time"
                value={t.value}
                label={t.label}
                checked={
                  t.value === ""
                    ? maxMinutes == null
                    : maxMinutes === Number.parseInt(t.value, 10)
                }
              />
            ))}
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <span className="text-sm font-medium">Humeur du groupe</span>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => (
                <ChipRadio
                  key={m.value}
                  name="mood"
                  value={m.value}
                  label={m.label}
                  checked={mood === m.value}
                />
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <span className="text-sm font-medium">Envie</span>
            <div className="flex flex-wrap gap-2">
              {ENVIES.map((e) => (
                <ChipRadio
                  key={e.value}
                  name="envie"
                  value={e.value}
                  label={e.label}
                  checked={envie === e.value}
                />
              ))}
            </div>
          </div>
        </div>

        <Button type="submit" size="lg" className="w-full sm:w-fit">
          <Sparkles className="size-4" />
          Trouver le bon jeu
        </Button>
      </form>

      {/* Résultats */}
      {results != null ? (
        results.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="Rien ne colle à ces critères"
            description="Essaie d'élargir le temps ou l'humeur — ou c'est le signe qu'il manque un jeu à ta collection."
          />
        ) : (
          <div className="flex flex-col gap-6">
            <section className="space-y-3">
              <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
                Mes {top3.length > 1 ? `${top3.length} propositions` : "proposition"}
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {top3.map((g, i) => (
                  <TonightCard key={g.id} game={g} rank={i + 1} />
                ))}
              </div>
            </section>

            {rest.length > 0 ? (
              <section className="space-y-3">
                <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
                  Aussi jouables
                </h2>
                <ul className="divide-y rounded-xl bg-card shadow-xs">
                  {rest.map((g) => (
                    <li key={g.id}>
                      <Link
                        href={`/library/${g.id}`}
                        className="flex min-h-12 items-center gap-3 px-4 py-2 transition active:bg-muted/50"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">
                            {g.name}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {explainPick(g).label}
                          </span>
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {formatPlayers(g.minPlayers, g.maxPlayers)}
                          {formatDuration(g.durationMin, g.durationMax)
                            ? ` · ${formatDuration(g.durationMin, g.durationMax)}`
                            : ""}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        )
      ) : null}
    </div>
  );
}

/** Radio native déguisée en chip — état géré par le navigateur, zéro JS. */
function ChipRadio({
  name,
  value,
  label,
  checked,
}: {
  name: string;
  value: string;
  label: string;
  checked: boolean;
}) {
  return (
    <label className="cursor-pointer">
      <input
        type="radio"
        name={name}
        value={value}
        defaultChecked={checked}
        className="peer sr-only"
      />
      <span
        className={cn(
          "inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm transition",
          "peer-checked:border-mustard-600 peer-checked:bg-mustard-600 peer-checked:font-medium peer-checked:text-white",
          "peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
        )}
      >
        {label}
      </span>
    </label>
  );
}

function TonightCard({
  game,
  rank,
}: {
  game: TonightGame & { imageUrl: string | null };
  rank: number;
}) {
  const duration = formatDuration(game.durationMin, game.durationMax);
  const reason = explainPick(game);
  const badge = { label: reason.label, cls: REASON_STYLES[reason.kind] };

  return (
    <Link
      href={`/library/${game.id}`}
      className={cn(
        "group overflow-hidden rounded-xl bg-card shadow-xs transition",
        "hover:-translate-y-0.5 hover:shadow-md active:translate-y-0",
        rank === 1 && "ring-2 ring-mustard-400",
      )}
    >
      <div className="relative h-28 bg-muted">
        {game.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={game.imageUrl}
            alt=""
            loading="lazy"
            className="size-full object-cover"
          />
        ) : (
          <GamePlaceholder name={game.name} className="size-full" />
        )}
        {rank === 1 ? (
          <span className="absolute left-2 top-2 rounded-full bg-mustard-600 px-2 py-0.5 text-xs font-semibold text-white shadow">
            Mon choix
          </span>
        ) : null}
      </div>
      <div className="space-y-2 p-4">
        <p className="line-clamp-2 font-semibold leading-tight">{game.name}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary" className="gap-1 font-normal">
            <Users className="size-3" />
            {formatPlayers(game.minPlayers, game.maxPlayers)}
          </Badge>
          {duration ? (
            <Badge variant="secondary" className="gap-1 font-normal">
              <Clock className="size-3" />
              {duration}
            </Badge>
          ) : null}
          {game.complexity != null ? (
            <ComplexityDots value={game.complexity} />
          ) : null}
        </div>
        <span
          className={cn(
            "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
            badge.cls,
          )}
        >
          {badge.label}
        </span>
      </div>
    </Link>
  );
}
