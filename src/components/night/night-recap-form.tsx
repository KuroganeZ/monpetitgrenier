// « Bilan de la soirée » : en un écran, à quoi on a joué et qui a gagné.
//
// Chaque jeu proposé se coche « Joué » d'un toucher ; une fois coché, on
// voit qui y a joué (les invités qui ont dit oui, cochés d'office) et on
// touche le gagnant parmi eux (ou « Personne », pour un coopératif). Les
// joueurs partent au journal : parties et victoires de chaque ami. « Un autre jeu ? » ajoute un jeu
// joué qui n'avait pas été proposé. Un seul bouton enregistre le tout.
//
// Remplace le parcours jeu par jeu (« Marquer joué », puis « Noter la
// partie » dans une fenêtre), qui restait le plus souvent inachevé.

"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus, Trophy, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { PlayerAvatar } from "@/components/player/player-avatar";
import type { NightRecapInput } from "@/lib/validation/night-recap";
import { cn } from "@/lib/utils";

type GameInfo = { id: string; name: string; imageUrl: string | null; thumbnailUrl: string | null };

type Props = {
  nightId: string;
  proposed: {
    nightGameId: string;
    game: GameInfo;
    played: boolean;
    winnerParticipantId: string | null;
    /** Joueurs déjà inscrits au journal pour ce jeu ; null si aucun. */
    playerParticipantIds: string[] | null;
  }[];
  /** Jeux de la collection qui n'étaient pas proposés. */
  others: GameInfo[];
  /** Les présents (oui, peut-être), dans l'ordre d'arrivée. */
  people: { id: string; name: string }[];
  /** Cochés d'office comme joueurs : les invités qui ont dit oui. */
  defaultPlayerIds: string[];
  action: (nightId: string, input: NightRecapInput) => Promise<{ ok: true } | { ok: false; error: string }>;
};

type Row = {
  key: string;
  game: GameInfo;
  nightGameId: string | null;
  played: boolean;
  players: string[];
  winner: string | null;
};

export function NightRecapForm({ nightId, proposed, others, people, defaultPlayerIds, action }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [rows, setRows] = useState<Row[]>(() =>
    proposed.map((p) => ({
      key: p.nightGameId,
      game: p.game,
      nightGameId: p.nightGameId,
      played: p.played,
      players: p.playerParticipantIds ?? defaultPlayerIds,
      winner: p.winnerParticipantId,
    })),
  );
  const [extraId, setExtraId] = useState("");
  const available = useMemo(
    () => others.filter((g) => !rows.some((r) => r.game.id === g.id)),
    [others, rows],
  );
  const playedCount = rows.filter((r) => r.played).length;

  function update(key: string, patch: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function addExtra() {
    const game = others.find((g) => g.id === extraId);
    if (!game) return;
    setRows((rs) => [...rs, { key: `extra-${game.id}`, game, nightGameId: null, played: true, players: defaultPlayerIds, winner: null }]);
    setExtraId("");
  }

  function submit() {
    const input: NightRecapInput = {
      games: rows
        .filter((r) => r.nightGameId != null)
        .map((r) => ({
          nightGameId: r.nightGameId!,
          played: r.played,
          playerParticipantIds: r.played ? r.players : [],
          winnerParticipantId: r.played ? r.winner : null,
        })),
      extraGames: rows
        .filter((r) => r.nightGameId == null)
        .map((r) => ({ gameId: r.game.id, playerParticipantIds: r.players, winnerParticipantId: r.winner })),
    };
    startTransition(async () => {
      const result = await action(nightId, input);
      if (!result.ok) return void toast.error(result.error);
      toast.success(
        playedCount > 0
          ? `Bilan enregistré : ${playedCount} jeu${playedCount > 1 ? "x" : ""} au journal.`
          : "Bilan enregistré.",
      );
      router.push(`/nights/${nightId}`);
    });
  }

  return (
    <div className="space-y-5 pb-28">
      <ul className="space-y-3">
        {rows.map((r) => (
          <li
            key={r.key}
            className={cn(
              "rounded-2xl border bg-card p-3 transition-colors",
              r.played ? "border-ink shadow-[0_3px_0_var(--color-ink)] dark:border-mustard-300" : "border-border",
            )}
          >
            <div className="flex items-center gap-3">
              <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-muted">
                {r.game.imageUrl ?? r.game.thumbnailUrl ? (
                  <GameImage imageUrl={r.game.imageUrl} thumbnailUrl={r.game.thumbnailUrl} sizes="56px" fit="contain" />
                ) : (
                  <GamePlaceholder name={r.game.name} className="size-full" />
                )}
              </div>
              <p className="min-w-0 flex-1 font-heading text-lg leading-tight font-extrabold">{r.game.name}</p>
              {r.nightGameId == null ? (
                <button
                  type="button"
                  onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                  aria-label={`Retirer ${r.game.name}`}
                  className="flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent"
                >
                  <X className="size-5" />
                </button>
              ) : (
                <button
                  type="button"
                  aria-pressed={r.played}
                  // Le nom du jeu, pour le lecteur d'écran : « Joué » seul
                  // ne dit pas lequel.
                  aria-label={`${r.game.name} joué`}
                  onClick={() => update(r.key, { played: !r.played })}
                  className={cn(
                    "flex h-11 shrink-0 items-center gap-1.5 rounded-lg border-2 px-3 font-heading text-[15px] font-bold tracking-wide transition",
                    r.played ? "border-ink bg-primary text-primary-foreground" : "border-border bg-background text-foreground",
                  )}
                >
                  <Check className={cn("size-4", !r.played && "opacity-30")} aria-hidden />
                  Joué
                </button>
              )}
            </div>

            {r.played && people.length > 0 ? (
              <>
                <fieldset className="mt-3 space-y-2">
                  <legend className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                    <Users className="size-3.5" aria-hidden />
                    Qui a joué ?
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {people.map((p) => {
                      const on = r.players.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          aria-pressed={on}
                          aria-label={`${p.name} a joué à ${r.game.name}`}
                          onClick={() =>
                            update(r.key, {
                              players: on ? r.players.filter((x) => x !== p.id) : [...r.players, p.id],
                              // Qui n'a pas joué ne peut pas avoir gagné.
                              winner: on && r.winner === p.id ? null : r.winner,
                            })
                          }
                          className={cn(
                            "flex h-11 items-center gap-2 rounded-full border-2 py-1 pr-3.5 pl-1 text-sm font-semibold transition",
                            on ? "border-ink bg-card" : "border-dashed border-border bg-background text-muted-foreground opacity-70",
                          )}
                        >
                          <PlayerAvatar name={p.name} size={32} />
                          {p.name}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <fieldset className="mt-3 space-y-2">
                  <legend className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                    <Trophy className="size-3.5" aria-hidden />
                    Qui a gagné ?
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {people
                      .filter((p) => r.players.includes(p.id))
                      .map((p) => {
                        const on = r.winner === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            aria-pressed={on}
                            onClick={() => update(r.key, { winner: on ? null : p.id })}
                            className={cn(
                              "flex h-11 items-center rounded-full border-2 px-3.5 text-sm font-semibold transition",
                              on ? "border-ink bg-mustard-300 text-ink" : "border-border bg-background",
                            )}
                          >
                            {p.name}
                          </button>
                        );
                      })}
                    <button
                      type="button"
                      aria-pressed={r.winner == null}
                      onClick={() => update(r.key, { winner: null })}
                      className={cn(
                        "flex h-11 items-center rounded-full border-2 px-3.5 text-sm font-semibold transition",
                        r.winner == null ? "border-ink bg-muted" : "border-border bg-background text-muted-foreground",
                      )}
                    >
                      Personne / coop
                    </button>
                  </div>
                </fieldset>
              </>
            ) : null}
          </li>
        ))}
      </ul>

      {available.length > 0 ? (
        <div className="space-y-2 rounded-2xl border border-dashed p-3">
          <label htmlFor="recap-extra" className="text-sm font-semibold">
            Vous avez joué à autre chose ?
          </label>
          <div className="flex gap-2">
            <select
              id="recap-extra"
              value={extraId}
              onChange={(e) => setExtraId(e.target.value)}
              className="h-11 min-w-0 flex-1 rounded-lg border border-field bg-card px-3 text-base"
            >
              <option value="">Choisir un jeu de la collection</option>
              {available.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <Button type="button" variant="outline" size="lg" onClick={addExtra} disabled={!extraId}>
              <Plus />
              Ajouter
            </Button>
          </div>
        </div>
      ) : null}

      {/* Le bouton reste sous le pouce, au-dessus de la barre du bas. */}
      <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 px-4 md:bottom-6">
        <div className="mx-auto max-w-2xl">
          <Button type="button" size="lg" className="h-14 w-full text-base shadow-lg" onClick={submit} disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Check />}
            {playedCount > 0
              ? `Enregistrer le bilan · ${playedCount} jeu${playedCount > 1 ? "x" : ""}`
              : "On n'a joué à rien de proposé"}
          </Button>
        </div>
      </div>
    </div>
  );
}
