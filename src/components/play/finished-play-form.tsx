// Saisie d'une partie terminée — la porte « c'est déjà fini ».
//
// Le moment visé n'est pas la table : c'est 1h du matin, les gens
// enfilent leur manteau, et le propriétaire a trente secondes. Tout est
// donc pré-rempli et rien n'est obligatoire au-delà des prénoms.
//
// Ce qui change par rapport au dialogue de soirée existant :
//   - le gagnant n'est plus demandé, il se déduit des scores ;
//   - les joueurs sont pré-remplis avec ceux de la dernière partie ;
//   - le record du jeu s'affiche pendant la saisie, ce qui donne enfin
//     une raison de remplir des chiffres qui ne ressortaient nulle part.

"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ScoreDirection } from "@prisma/client";
import { Flame, Loader2, Minus, Plus, Trophy, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { PlayPodium, type PodiumPlayer } from "@/components/play/play-podium";
import {
  SCORE_DIRECTION_LABELS,
  deriveWinners,
  rankEntries,
  resultSentence,
} from "@/lib/score";
import { PLAY_CONTEXTS } from "@/lib/validation/play";
import { ChoiceGroup } from "@/components/shared/choice-group";
import { ScoreSheetButton } from "./score-sheet";
import { PlayerNameOptions, PlayerPicker } from "./player-picker";
import { addName, tableLines } from "@/lib/player-picks";
import type { PlayerPicks } from "@/server/players";
import type { SheetValues } from "@/lib/score-sheet";
import type { GuideDecompte } from "@/lib/validation/rules-guide";

type ActionResult =
  | { ok: true; playId: string }
  | { ok: false; error: string };

type Line = { key: string; name: string; score: string };

type Props = {
  outside?: boolean;
  gameId: string;
  gameName: string;
  initialDirection: ScoreDirection;
  /** Prénoms proposés — ceux de la dernière partie de ce jeu. */
  suggestedNames: string[];
  /** Le carnet et les tablées récentes (getPlayerPicks). */
  picks: PlayerPicks;
  record: { playerName: string; score: number } | null;
  action: (gameId: string, input: unknown) => Promise<ActionResult>;
  /** Le décompte du guide des règles (catégories de points), s'il y en a un. */
  scoreSheet?: GuideDecompte | null;
};

const DIRECTION_OPTIONS = [
  { value: "HIGHEST", label: "Le plus" },
  { value: "LOWEST", label: "Le moins" },
  { value: "COOP", label: "Coopératif" },
] as const satisfies readonly { value: ScoreDirection; label: string }[];

const CONTEXT_LABELS: Record<(typeof PLAY_CONTEXTS)[number], string> = {
  SOLO: "Tout seul",
  MAISON: "À la maison",
  EXTERIEUR: "Ailleurs",
};

let keyCounter = 0;
const nextKey = () => `l${keyCounter++}`;

const blankLine = (): Line => ({ key: nextKey(), name: "", score: "" });

const CONTEXT_OPTIONS = PLAY_CONTEXTS.map((c) => ({
  value: c,
  label: CONTEXT_LABELS[c],
}));

export function FinishedPlayForm({
  outside = false,
  gameId,
  gameName,
  initialDirection,
  suggestedNames,
  picks,
  record,
  action,
  scoreSheet = null,
}: Props) {
  const router = useRouter();
  // Les cases de la feuille de score : gardées ici, la feuille refermée.
  const [sheet, setSheet] = useState<SheetValues>({});
  const [pending, startTransition] = useTransition();

  const [memory, setMemory] = useState("");
  const [direction, setDirection] = useState<ScoreDirection>(initialDirection);
  const [coopWon, setCoopWon] = useState(false);
  const [context, setContext] =
    useState<(typeof PLAY_CONTEXTS)[number]>(outside ? "EXTERIEUR" : "MAISON");
  const [playedAt, setPlayedAt] = useState(() => {
    const d = new Date();
    // Format aaaa-mm-jj en heure locale — toISOString() décalerait d'un
    // jour pour quiconque est à l'est de Greenwich en soirée.
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  });

  const [lines, setLines] = useState<Line[]>(() =>
    suggestedNames.length > 0
      ? suggestedNames.map((name) => ({ key: nextKey(), name, score: "" }))
      : [{ key: nextKey(), name: "", score: "" }],
  );

  function patch(key: string, changes: Partial<Line>) {
    setLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, ...changes } : l)),
    );
  }

  function bump(key: string, delta: number) {
    setLines((prev) =>
      prev.map((l) => {
        if (l.key !== key) return l;
        const current = l.score === "" || l.score === "-" ? 0 : Number(l.score);
        return { ...l, score: String(current + delta) };
      }),
    );
  }

  // Classement et vainqueurs, recalculés à chaque frappe. C'est ce qui
  // permet d'annoncer le résultat AVANT d'enregistrer.
  const entries = useMemo(
    () =>
      lines.map((l) => ({
        playerId: l.key,
        score: l.score === "" || l.score === "-" ? null : Number(l.score),
        name: l.name,
      })),
    [lines],
  );

  const ranked = useMemo(
    () => rankEntries(entries, direction),
    [entries, direction],
  );

  // Le rang de chaque ligne, SANS réordonner les lignes à l'écran.
  //
  // Première version : on rendait `ranked` directement, donc les lignes se
  // réordonnaient à chaque frappe. Taper « 92 » déplaçait la ligne entre le
  // « 9 » et le « 2 » — le champ partait sous le doigt en pleine saisie.
  // L'ordre affiché reste donc celui de la saisie, et seul le numéro bouge.
  const rankByKey = useMemo(() => {
    const m = new Map<string, number>();
    ranked.forEach((e, i) => {
      if (e.score != null) m.set(e.playerId, i + 1);
    });
    return m;
  }, [ranked]);

  const winners = useMemo(
    () => new Set(deriveWinners(entries, direction, coopWon)),
    [entries, direction, coopWon],
  );

  const sentence = useMemo(() => {
    const names = new Map(
      entries.filter((e) => e.name.trim()).map((e) => [e.playerId, e.name.trim()]),
    );
    const top = ranked.find((e) => winners.has(e.playerId))?.score ?? null;
    return resultSentence([...winners], names, top, direction);
  }, [entries, ranked, winners, direction]);

  // Le podium affiché après l'enregistrement (PlayPodium), figé au moment
  // de l'envoi.
  const [podium, setPodium] = useState<{ players: PodiumPlayer[]; sentence: string } | null>(null);

  /** Le classement pour le podium, ou null : coopératif ou moins de deux scores. */
  function podiumPlayers(): PodiumPlayer[] | null {
    if (direction === "COOP") return null;
    const scored = ranked
      .filter((e) => e.name.trim() !== "" && e.score != null)
      .map((e) => ({ name: e.name.trim(), score: e.score, winner: winners.has(e.playerId) }));
    return scored.length >= 2 ? scored : null;
  }

  function goToHistory() {
    router.push(outside ? "/history?filtre=hors" : `/library/${gameId}?onglet=parties`);
    router.refresh();
  }

  const namedCount = lines.filter((l) => l.name.trim() !== "").length;

  // Le libellé du bouton reste TOUJOURS une action. Une première version
  // y mettait `sentence` directement : sans score saisi, resultSentence
  // retombe sur « Partie enregistrée » — le bouton annonçait donc comme
  // faite une action qu'on n'avait pas encore déclenchée.
  // L'annonce du résultat, elle, s'affiche au-dessus quand elle existe.
  const buttonLabel =
    namedCount === 0 ? "Ajoute un joueur" : "Enregistrer la partie";
  const hasResult = winners.size > 0;

  function submit() {
    if (!playedAt) return toast.error("Choisis une date.");
    const filled = lines.filter((l) => l.name.trim() !== "");
    if (filled.length === 0) {
      toast.error("Ajoute au moins un joueur.");
      return;
    }

    startTransition(async () => {
      const result = await action(gameId, {
        outsideTitle: outside && !gameId ? gameName : undefined,
        memory,
        playedAt: new Date(playedAt).toISOString(),
        context,
        scoreDirection: direction,
        coopWon,
        lines: filled.map((l) => ({ name: l.name.trim(), score: l.score })),
      });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      // Une partie à scores : le podium d'abord, le carnet ensuite.
      const players = podiumPlayers();
      if (players) {
        setPodium({ players, sentence });
        return;
      }
      toast.success(sentence);
      goToHistory();
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {podium ? (
        <PlayPodium
          gameName={gameName}
          players={podium.players}
          sentence={podium.sentence}
          onDone={goToHistory}
        />
      ) : null}
      {/* Sens de victoire — réglé sur le JEU, pas sur la partie. On ne le
          redemandera plus la prochaine fois. */}
      <fieldset className="space-y-2">
        <legend className="pb-1 text-sm font-medium text-muted-foreground">
          Comment on gagne à {gameName} ?
        </legend>
        <ChoiceGroup
          label={`Comment on gagne à ${gameName} ?`}
          value={direction}
          options={DIRECTION_OPTIONS}
          onChange={setDirection}
        />
        <p className="text-xs text-muted-foreground">
          {SCORE_DIRECTION_LABELS[direction]}. Enregistré sur le jeu — tu ne
          le rediras plus.
        </p>
      </fieldset>

      {/* Les joueurs. Cible tactile 44 px partout : on saisit debout. */}
      <div className="overflow-hidden rounded-xl bg-card shadow-xs">
        {entries.map((entry) => {
          const line = lines.find((l) => l.key === entry.playerId)!;
          const isWinner = winners.has(entry.playerId);
          const hasName = entry.name.trim() !== "";
          const rank = rankByKey.get(entry.playerId);

          return (
            // flex-wrap + w-full sur le groupe de boutons : sur 375 px, le
            // rang, l'avatar, le prénom, trois boutons de 44 px et la croix
            // ne tiennent pas sur une ligne — le champ prénom se réduisait
            // à « Pré… » et la page débordait horizontalement. Les
            // contrôles de score passent donc sous le prénom en mobile, et
            // reviennent sur la même ligne dès qu'il y a la place.
            <div
              key={entry.playerId}
              className="flex flex-wrap items-center gap-2 border-b p-2 last:border-b-0 sm:flex-nowrap sm:gap-3 sm:p-3"
            >
              <span className="w-4 shrink-0 text-center text-xs tabular-nums text-muted-foreground">
                {direction === "COOP" || rank == null ? "·" : rank}
              </span>

              {hasName ? (
                <PlayerAvatar name={entry.name} size={36} />
              ) : (
                <span className="size-9 shrink-0 rounded-full bg-muted" />
              )}

              <div className="min-w-24 flex-1">
                <Input
                  value={line.name}
                  onChange={(e) => patch(line.key, { name: e.target.value })}
                  placeholder="Prénom"
                  aria-label="Prénom du joueur"
                  list="mpg-carnet"
                  autoComplete="off"
                  className="h-11 border-0 bg-transparent px-1 text-base shadow-none focus-visible:ring-1"
                />
              </div>

              {isWinner ? (
                // Monté seulement pour le meneur : pop rejoue à chaque
                // prise de tête, comme dans le compteur en direct.
                <Trophy
                  className="size-4 shrink-0 animate-pop text-mustard-600"
                  aria-label="En tête"
                />
              ) : null}

              {direction !== "COOP" ? (
                <div className="order-last flex w-full shrink-0 items-center justify-end gap-1 sm:order-none sm:w-auto">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => bump(line.key, -1)}
                    aria-label={`Retirer un point à ${line.name || "ce joueur"}`}
                    className="size-11 p-0"
                  >
                    <Minus className="size-4" />
                  </Button>
                  <Input
                    value={line.score}
                    onChange={(e) =>
                      patch(line.key, {
                        score: e.target.value.replace(/[^\d-]/g, ""),
                      })
                    }
                    inputMode="numeric"
                    placeholder="—"
                    aria-label={`Score de ${line.name || "ce joueur"}`}
                    className="h-11 w-16 px-1 text-center text-base font-semibold tabular-nums"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => bump(line.key, 1)}
                    aria-label={`Ajouter un point à ${line.name || "ce joueur"}`}
                    className="size-11 p-0"
                  >
                    <Plus className="size-4" />
                  </Button>
                </div>
              ) : null}

              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  setLines((prev) => prev.filter((l) => l.key !== line.key))
                }
                aria-label={`Retirer ${line.name || "cette ligne"}`}
                className="size-11 shrink-0 p-0 text-muted-foreground"
              >
                <X className="size-4" />
              </Button>
            </div>
          );
        })}
      </div>

      <PlayerNameOptions id="mpg-carnet" known={picks.known} />
      <PlayerPicker
        known={picks.known}
        tables={picks.tables}
        current={lines.map((l) => l.name)}
        onAdd={(name) => setLines((prev) => addName(prev, name, blankLine))}
        onUseTable={(names) => setLines(tableLines(names, blankLine))}
      />

      {scoreSheet && direction !== "COOP" ? (
        <ScoreSheetButton
          categories={scoreSheet}
          players={lines.filter((l) => l.name.trim()).map((l) => ({ key: l.key, name: l.name.trim() }))}
          values={sheet}
          onValuesChange={setSheet}
          onApply={(totals) =>
            setLines((prev) =>
              prev.map((l) => (l.key in totals ? { ...l, score: String(totals[l.key]) } : l)),
            )
          }
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => setLines((prev) => [...prev, blankLine()])}
          className="min-h-11"
        >
          <Plus />
          Ajouter un joueur
        </Button>

        {direction === "COOP" ? (
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={coopWon}
              onChange={(e) => setCoopWon(e.target.checked)}
              className="size-5"
            />
            On a battu le jeu
          </label>
        ) : null}
      </div>

      {/* Le record : la raison de saisir des chiffres. */}
      {record && direction !== "COOP" ? (
        <p className="flex items-center gap-2 rounded-lg border border-dashed bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
          <Flame className="size-4 shrink-0 text-tomato" />
          Record sur ce jeu — {record.playerName}, {record.score} pts
        </p>
      ) : null}

      {/* Quand et où. Replié : neuf fois sur dix c'est aujourd'hui, à la
          maison, et ouvrir un dépliant coûte moins qu'un champ de plus. */}
      <details className="rounded-lg bg-card shadow-xs">
        <summary className="min-h-11 cursor-pointer list-none px-4 py-3 text-sm text-muted-foreground">
          Quand et où — {playedAt.split("-").reverse().join("/")}, {CONTEXT_LABELS[context].toLowerCase()}
        </summary>
        <div className="space-y-3 border-t px-4 py-3">
          <div className="space-y-1.5">
            <Label htmlFor="playedAt">Date</Label>
            <Input
              id="playedAt"
              type="date"
              value={playedAt}
              onChange={(e) => setPlayedAt(e.target.value)}
              className="h-11"
            />
          </div>
          <div className="space-y-1.5">
            <span className="text-sm font-medium">Contexte</span>
            <ChoiceGroup
              label="Contexte de la partie"
              value={context}
              options={CONTEXT_OPTIONS}
              onChange={setContext}
            />
          </div>
        </div>
      </details>

      <label className="space-y-2 text-sm font-medium">
        Un souvenir de la partie (facultatif)
        <textarea value={memory} onChange={e => setMemory(e.target.value)} maxLength={400}
          placeholder="La dernière manche, une alliance inattendue…"
          className="mt-2 block min-h-20 w-full rounded-xl border bg-card p-3 text-base" />
      </label>

      {/* L'annonce, avant d'enregistrer. C'est ce qu'on dirait à voix
          haute à la table — le « moment de bascule » d'une soirée. */}
      {/* Volontairement NON collant. Une version précédente épinglait ce
          bloc en bas : il recouvrait les dernières lignes de joueurs,
          c'est-à-dire précisément ce qu'on est en train de saisir. Le
          formulaire tient en un écran et demi — un bouton qu'on atteint
          en faisant défiler vaut mieux qu'un bouton qui cache le travail. */}
      <div className="space-y-2">
        {hasResult ? (
          // fade-up à l'apparition (premier score saisi) : l'annonce
          // arrive au lieu de pousser brutalement le bouton vers le bas.
          <p className="animate-fade-up rounded-lg bg-mustard-100 px-4 py-3 text-center font-medium text-mustard-900 dark:bg-mustard-300/15 dark:text-mustard-100">
            {sentence}
          </p>
        ) : null}
        <Button
          type="button"
          onClick={submit}
          disabled={pending || namedCount === 0}
          size="lg"
          className="min-h-12 w-full text-base"
        >
          {pending ? <Loader2 className="animate-spin" /> : null}
          {buttonLabel}
        </Button>
      </div>
    </div>
  );
}
