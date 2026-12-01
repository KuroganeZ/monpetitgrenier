// Compteur de points en direct — la porte « pendant qu'on joue ».
//
// Ici le téléphone est posé sur la table, pas dans la poche : les chiffres
// sont gros, les boutons larges, et on n'écrit rien tant que la partie
// n'est pas finie.
//
// La partie en cours est gardée dans le navigateur (localStorage) et non
// en base. Deux raisons : une partie interrompue n'est pas une partie, et
// la mettre en base obligerait à inventer un statut « brouillon » que tout
// le reste de l'app devrait ensuite apprendre à ignorer — les stats, la
// dormance, le coût par partie. Le brouillon vit donc du côté où il a du
// sens, et disparaît tout seul.
//
// À la table, il sert aussi de « mode partie en cours » : à qui le tour
// (et la manche), depuis quand on joue, l'écran gardé allumé, la feuille
// de score du guide (décompte final) et ses règles sous la main. Tout ça
// est gardé avec le brouillon : aller lire une fiche ne perd rien.

"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import type { ScoreDirection } from "@prisma/client";
import { Check, ChevronRight, Loader2, Minus, Plus, RotateCcw, Trophy } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { WhoStarts } from "@/components/play/who-starts";
import { Input } from "@/components/ui/input";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { PlayPodium, type PodiumPlayer } from "@/components/play/play-podium";
import {
  SCORE_DIRECTION_LABELS,
  deriveWinners,
  rankEntries,
  resultSentence,
} from "@/lib/score";
import { cn } from "@/lib/utils";
import { ChoiceGroup } from "@/components/shared/choice-group";
import { liveDraftKey } from "@/lib/rules-guide/party-hint";
import type { SheetValues } from "@/lib/score-sheet";
import { clampTurn, elapsedLabel, nextTurn, startTurn, type Turn } from "@/lib/live-turn";
import type { GuideDecompte } from "@/lib/validation/rules-guide";
import { ScoreSheetButton } from "./score-sheet";
import { PlayRulesButton, type PlayRules } from "./play-rules";
import { useWakeLock } from "./use-wake-lock";
import * as m from "motion/react-m";
import { SNAP_SPRING } from "@/components/motion/springs";
import { AnimatedList } from "@/components/motion/animated-list";

type ActionResult =
  | { ok: true; playId: string }
  | { ok: false; error: string };

type Line = { key: string; name: string; score: number };

type Draft = {
  direction: ScoreDirection;
  lines: Line[];
  /** Les cases de la feuille de score, s'il y en a une. */
  sheet?: SheetValues;
  /** À qui le tour, et la manche. */
  turn?: Turn | null;
  /** Le début de la partie (ISO), pour « commencée il y a 42 min ». */
  startedAt?: string;
};

type Props = {
  gameId: string;
  gameName: string;
  initialDirection: ScoreDirection;
  suggestedNames: string[];
  record: { playerName: string; score: number } | null;
  action: (gameId: string, input: unknown) => Promise<ActionResult>;
  /** Le décompte du guide des règles (catégories de points), s'il y en a un. */
  scoreSheet?: GuideDecompte | null;
  /** Les règles sous la main (fiches épinglées, étapes du tour), s'il y a un guide. */
  rules?: PlayRules | null;
};

/** Incréments proposés. Couvre la majorité des jeux à points. */
const STEPS = [1, 5, 10] as const;

const DIRECTION_OPTIONS = [
  { value: "HIGHEST", label: "Le plus" },
  { value: "LOWEST", label: "Le moins" },
  { value: "COOP", label: "Coopératif" },
] as const satisfies readonly { value: ScoreDirection; label: string }[];

const STEP_OPTIONS = STEPS.map((s) => ({ value: String(s), label: `+${s}` }));

let keyCounter = 0;
const nextKey = () => `p${keyCounter++}`;

// La même clé est lue par « Ta partie » dans le guide des règles, pour
// proposer le nombre de joueurs de la partie en cours.
const draftKey = liveDraftKey;

/** Lecture brute du brouillon. Tolère un stockage indisponible. */
function readRawDraft(gameId: string): string | null {
  try {
    return window.localStorage.getItem(draftKey(gameId));
  } catch {
    return null;
  }
}

function parseDraft(raw: string | null): Draft | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Draft;
    return Array.isArray(parsed.lines) && parsed.lines.length > 0
      ? parsed
      : null;
  } catch {
    return null;
  }
}

/**
 * localStorage est un état externe et mutable : useSyncExternalStore est
 * l'API prévue pour le lire sans casser l'hydratation (l'instantané
 * serveur vaut null, puisqu'il n'y a pas de stockage là-bas).
 *
 * On ne s'abonne qu'à l'événement `storage`, qui ne concerne que les
 * AUTRES onglets. C'est suffisant : dans cet onglet-ci, c'est nous qui
 * écrivons, et un rechargement suffit à relire.
 */
function subscribeToStorage(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

export function LivePlayForm({
  gameId,
  gameName,
  initialDirection,
  suggestedNames,
  record,
  action,
  scoreSheet = null,
  rules = null,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [started, setStarted] = useState(false);
  const [sheet, setSheet] = useState<SheetValues>({});
  const [turn, setTurn] = useState<Turn | null>(null);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [keepAwake, setKeepAwake] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [direction, setDirection] = useState<ScoreDirection>(initialDirection);
  const [coopWon, setCoopWon] = useState(false);
  const [step, setStep] = useState<(typeof STEPS)[number]>(1);
  const [confirming, setConfirming] = useState(false);

  const [lines, setLines] = useState<Line[]>(() =>
    (suggestedNames.length > 0 ? suggestedNames : [""]).map((name) => ({
      key: nextKey(),
      name,
      score: 0,
    })),
  );

  // Reprise d'une partie interrompue — PROPOSÉE, jamais automatique.
  //
  // Une première version reprenait toute seule au montage. Deux problèmes :
  // le compilateur React refuse un setState synchrone dans un effet, et
  // surtout c'était le mauvais comportement — arriver sur l'écran pour
  // lancer une nouvelle partie et se faire écraser sa mise en place par
  // celle d'hier soir est plus agaçant que de cliquer « Reprendre ».
  const rawDraft = useSyncExternalStore(
    subscribeToStorage,
    () => readRawDraft(gameId),
    () => null,
  );
  const draft = useMemo(() => parseDraft(rawDraft), [rawDraft]);
  const [draftDismissed, setDraftDismissed] = useState(false);
  const showResume = draft != null && !started && !draftDismissed;

  // Sauvegarde à chaque changement, une fois la partie lancée.
  useEffect(() => {
    if (!started) return;
    try {
      window.localStorage.setItem(
        draftKey(gameId),
        JSON.stringify({
          direction,
          lines,
          sheet,
          turn,
          startedAt: startedAt ?? undefined,
        } satisfies Draft),
      );
    } catch {
      // Navigation privée ou stockage plein : on continue sans filet.
      // Perdre la reprise est ennuyeux, bloquer la partie serait pire.
    }
  }, [started, gameId, direction, lines, sheet, turn, startedAt]);

  // « Commencée il y a 42 min » : l'heure se rafraîchit chaque minute.
  useEffect(() => {
    if (!started) return;
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [started]);

  // L'écran reste allumé pendant la partie (jusqu'au podium).
  const { supported: canKeepAwake } = useWakeLock(started && keepAwake);

  const clearDraft = useCallback(() => {
    try {
      window.localStorage.removeItem(draftKey(gameId));
    } catch {
      // Sans effet si le stockage est indisponible.
    }
  }, [gameId]);

  const entries = useMemo(
    () => lines.map((l) => ({ playerId: l.key, score: l.score, name: l.name })),
    [lines],
  );

  const ranked = useMemo(
    () => rankEntries(entries, direction),
    [entries, direction],
  );

  const winners = useMemo(
    () => new Set(deriveWinners(entries, direction, coopWon)),
    [entries, direction, coopWon],
  );

  const rankByKey = useMemo(() => {
    const m = new Map<string, number>();
    ranked.forEach((e, i) => m.set(e.playerId, i + 1));
    return m;
  }, [ranked]);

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
    router.push(`/library/${gameId}?onglet=parties`);
    router.refresh();
  }

  const playerNames = lines.map((l) => l.name.trim()).filter(Boolean);
  // Les joueurs nommés, dans l'ordre : celui du tour de jeu.
  const named = lines.filter((l) => l.name.trim());
  const elapsed = elapsedLabel(startedAt, now);

  function bump(key: string, delta: number) {
    setLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, score: l.score + delta } : l)),
    );
  }

  function finish() {
    const filled = lines.filter((l) => l.name.trim() !== "");
    if (filled.length === 0) {
      toast.error("Ajoute au moins un joueur.");
      return;
    }
    startTransition(async () => {
      const result = await action(gameId, {
        playedAt: new Date().toISOString(),
        context: "MAISON",
        scoreDirection: direction,
        coopWon,
        lines: filled.map((l) => ({
          name: l.name.trim(),
          score: String(l.score),
        })),
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      clearDraft();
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

  // ─── Mise en place : qui joue ? ───────────────────────────────────────
  if (!started) {
    return (
      <div className="flex flex-col gap-6">
        {showResume && draft ? (
          <div className="space-y-3 rounded-xl border border-mustard-300 bg-mustard-50 p-4 dark:bg-mustard-300/10">
            <p className="font-medium">Une partie est en cours</p>
            <p className="text-sm text-muted-foreground">
              {draft.lines
                .filter((l) => l.name.trim())
                .map((l) => `${l.name} ${l.score}`)
                .join(" · ")}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => {
                  clearDraft();
                  setDraftDismissed(true);
                }}
              >
                Recommencer
              </Button>
              <Button
                type="button"
                className="flex-1"
                onClick={() => {
                  setLines(draft.lines);
                  setDirection(draft.direction);
                  setSheet(draft.sheet ?? {});
                  setTurn(
                    clampTurn(draft.turn, draft.lines.filter((l) => l.name.trim()).length),
                  );
                  setStartedAt(draft.startedAt ?? new Date().toISOString());
                  setNow(Date.now());
                  setStarted(true);
                }}
              >
                Reprendre
              </Button>
            </div>
          </div>
        ) : null}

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
            {SCORE_DIRECTION_LABELS[direction]}
          </p>
        </fieldset>

        <AnimatedList
          collapse
          className="overflow-hidden rounded-xl bg-card shadow-xs"
          itemClassName="border-b last:border-b-0"
        >
          {lines.map((line) => (
            <div key={line.key} className="flex items-center gap-3 p-2">
              {line.name.trim() ? (
                <PlayerAvatar name={line.name} size={36} />
              ) : (
                <span className="size-9 shrink-0 rounded-full bg-muted" />
              )}
              <Input
                value={line.name}
                onChange={(e) =>
                  setLines((prev) =>
                    prev.map((l) =>
                      l.key === line.key ? { ...l, name: e.target.value } : l,
                    ),
                  )
                }
                placeholder="Prénom"
                aria-label="Prénom du joueur"
                className="border-0 bg-transparent text-base shadow-none focus-visible:ring-1"
              />
              <Button
                type="button"
                variant="ghost"
                aria-label={`Retirer ${line.name || "cette ligne"}`}
                onClick={() =>
                  setLines((prev) => prev.filter((l) => l.key !== line.key))
                }
                className="size-11 shrink-0 p-0 text-muted-foreground"
              >
                ×
              </Button>
            </div>
          ))}
        </AnimatedList>

        <Button
          type="button"
          variant="outline"
          onClick={() =>
            setLines((prev) => [...prev, { key: nextKey(), name: "", score: 0 }])
          }
        >
          <Plus />
          Ajouter un joueur
        </Button>

        <WhoStarts names={playerNames} />

        <Button
          type="button"
          size="lg"
          className="w-full text-base"
          disabled={lines.every((l) => l.name.trim() === "")}
          onClick={() => {
            setStartedAt(new Date().toISOString());
            setNow(Date.now());
            setTurn(startTurn(0));
            setStarted(true);
          }}
        >
          C&apos;est parti
        </Button>
      </div>
    );
  }

  // ─── En partie : le compteur ──────────────────────────────────────────
  return (
    <div className="flex flex-col gap-5">
      {podium ? (
        <PlayPodium
          gameName={gameName}
          players={podium.players}
          sentence={podium.sentence}
          onDone={goToHistory}
        />
      ) : null}
      {/* À qui le tour : l'ordre des joueurs saisis, à partir de celui
          qui commence. La manche change quand le tour lui revient. */}
      {turn && named[turn.index] ? (
        <m.section
          aria-label="Tour de jeu"
          // Balayé vers la gauche : joueur suivant (le bouton fait pareil).
          drag={named.length > 1 ? "x" : false}
          dragSnapToOrigin
          dragElastic={{ left: 0.5, right: 0.15 }}
          dragConstraints={{ left: 0, right: 0 }}
          onDragEnd={(_, info) => {
            if (info.offset.x < -60 || info.velocity.x < -400) {
              setTurn((t) => (t ? nextTurn(t, named.length) : t));
            }
          }}
          style={{ touchAction: "pan-y" }}
          className="flex flex-col gap-3 overflow-hidden rounded-xl bg-ink p-3 text-ink-foreground shadow-box"
        >
          <div className="flex items-center gap-3">
            <PlayerAvatar name={named[turn.index].name} size={44} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold tracking-wide uppercase opacity-80">
                Manche {turn.round}
                {elapsed ? ` · commencée ${elapsed}` : null}
              </p>
              {/* Le prénom suivant arrive par la droite (nouvelle clé à chaque tour). */}
              <div aria-live="polite" className="overflow-hidden">
                <m.p
                  key={`${turn.round}-${turn.index}`}
                  initial={{ x: 48, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={SNAP_SPRING}
                  className="truncate font-heading text-xl font-extrabold"
                >
                  C&apos;est à {named[turn.index].name}
                </m.p>
              </div>
            </div>
            {named.length > 1 ? (
              <Button
                type="button"
                onClick={() => setTurn((t) => (t ? nextTurn(t, named.length) : t))}
                className="h-12 shrink-0 bg-mustard-300 text-ink hover:bg-mustard-200"
              >
                Suivant
                <ChevronRight />
              </Button>
            ) : null}
          </div>
          {turn.round === 1 && turn.index === turn.first && named.length > 1 ? (
            <div role="group" aria-label="Premier joueur" className="flex flex-wrap items-center gap-1.5 text-sm">
              <span className="opacity-80">Premier joueur&nbsp;:</span>
              {named.map((l, i) => (
                <button
                  key={l.key}
                  type="button"
                  aria-pressed={i === turn.first}
                  onClick={() => setTurn(startTurn(i))}
                  className={cn(
                    "min-h-9 rounded-full border px-3 font-medium transition",
                    i === turn.first
                      ? "border-mustard-300 bg-mustard-300 text-ink"
                      : "border-ink-foreground/30 hover:bg-ink-foreground/10",
                  )}
                >
                  {l.name}
                </button>
              ))}
              <WhoStarts names={playerNames} variant="ghost" size="sm" />
            </div>
          ) : null}
        </m.section>
      ) : (
        <WhoStarts names={playerNames} variant="ghost" size="sm" className="self-end" />
      )}

      {/* Les outils de la table : les règles, la feuille de score du
          guide, l'écran gardé allumé. */}
      {rules || (scoreSheet && direction !== "COOP") || canKeepAwake ? (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2 empty:hidden">
            {rules ? <PlayRulesButton rules={rules} /> : null}
            {scoreSheet && direction !== "COOP" ? (
              <ScoreSheetButton
                categories={scoreSheet}
                players={named.map((l) => ({ key: l.key, name: l.name.trim() }))}
                values={sheet}
                onValuesChange={setSheet}
                onApply={(totals) =>
                  setLines((prev) =>
                    prev.map((l) => (l.key in totals ? { ...l, score: totals[l.key] } : l)),
                  )
                }
              />
            ) : null}
          </div>
          {canKeepAwake ? (
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={keepAwake}
                onChange={(e) => setKeepAwake(e.target.checked)}
                className="size-5 accent-primary"
              />
              Garder l&apos;écran allumé pendant la partie
            </label>
          ) : null}
        </div>
      ) : null}

      {/* Pas de tri à l'écran : la ligne de quelqu'un ne doit pas se
          déplacer sous son doigt quand un autre marque des points. */}
      <div className="flex flex-col gap-3">
        {lines.map((line) => {
          const rank = rankByKey.get(line.key);
          const isLeader = winners.has(line.key);
          return (
            <div
              key={line.key}
              className={cn(
                // transition-colors : la carte du meneur se teinte en
                // douceur au lieu de clignoter quand la tête change.
                "rounded-xl border border-transparent bg-card p-3 shadow-xs transition-colors",
                isLeader && "border-mustard-400 bg-mustard-50 dark:bg-mustard-300/10",
              )}
            >
              <div className="flex items-center gap-3">
                <PlayerAvatar name={line.name || "?"} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate font-medium">
                    {line.name}
                    {isLeader ? (
                      // Le trophée n'est monté que pour le meneur : pop
                      // joue à chaque prise de tête, pas à chaque point.
                      <Trophy
                        className="size-4 shrink-0 animate-pop text-mustard-600"
                        aria-label="En tête"
                      />
                    ) : null}
                  </p>
                  {direction !== "COOP" && rank ? (
                    <p className="text-xs text-muted-foreground">
                      {rank}
                      <sup>{rank === 1 ? "er" : "e"}</sup>
                    </p>
                  ) : null}
                </div>
                {/* key = le score : chaque changement remonte le <span>,
                    ce qui rejoue « bump ». Le téléphone est posé au milieu
                    de la table ; ce petit toc confirme de loin que le
                    point est bien compté, sans relire le chiffre. */}
                <span
                  key={line.score}
                  className="animate-bump text-3xl font-semibold tabular-nums"
                >
                  {line.score}
                </span>
              </div>

              {direction !== "COOP" ? (
                <div className="mt-3 flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => bump(line.key, -step)}
                    aria-label={`Retirer ${step} à ${line.name}`}
                    className="h-12 flex-1"
                  >
                    <Minus />
                    {step}
                  </Button>
                  <Button
                    type="button"
                    onClick={() => bump(line.key, step)}
                    aria-label={`Ajouter ${step} à ${line.name}`}
                    className="h-12 flex-1"
                  >
                    <Plus />
                    {step}
                  </Button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {direction !== "COOP" ? (
        <fieldset className="space-y-2">
          {/* « Pas d'incrément » se lisait « aucun incrément » : en
              français, « pas » est autant la négation que la mesure. */}
          <legend className="pb-1 text-sm text-muted-foreground">
            Combien de points à la fois&nbsp;?
          </legend>
          <ChoiceGroup
            label="Combien de points à la fois ?"
            value={String(step)}
            options={STEP_OPTIONS}
            onChange={(v) => setStep(Number(v) as (typeof STEPS)[number])}
          />
        </fieldset>
      ) : (
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={coopWon}
            onChange={(e) => setCoopWon(e.target.checked)}
            className="size-5"
          />
          On a battu le jeu
        </label>
      )}

      {record && direction !== "COOP" ? (
        <p className="rounded-lg border border-dashed bg-muted/30 px-4 py-2 text-center text-sm text-muted-foreground">
          Record à battre — {record.playerName}, {record.score} pts
        </p>
      ) : null}

      {confirming ? (
        <div className="space-y-2 rounded-xl border border-mustard-300 bg-mustard-50 p-4 dark:bg-mustard-300/10">
          <p className="text-center font-medium">{sentence}</p>
          <p className="text-center text-sm text-muted-foreground">
            On enregistre la partie&nbsp;?
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-12 flex-1"
              onClick={() => setConfirming(false)}
            >
              <RotateCcw />
              On continue
            </Button>
            <Button
              type="button"
              className="h-12 flex-1"
              disabled={pending}
              onClick={finish}
            >
              {pending ? <Loader2 className="animate-spin" /> : <Check />}
              Enregistrer
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="w-full text-base"
          onClick={() => setConfirming(true)}
        >
          Terminer la partie
        </Button>
      )}
    </div>
  );
}
