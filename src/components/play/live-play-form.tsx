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
//
// Trois façons de compter, au choix pendant la partie (et la feuille du
// guide d'emblée quand il y en a une) : le compteur (+/−, avec le pas
// retenu pour ce jeu), le tableau par manche, ou la feuille du guide en
// grand. Toutes écrivent au même journal (lib/live-score.ts) : annuler le
// dernier coup, la courbe et la revanche en découlent.

"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import type { ScoreDirection } from "@prisma/client";
import { Check, ChevronRight, Clock3, Loader2, Plus, RotateCcw } from "lucide-react";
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
import { clampTurn, elapsedMs, previousTurn, resumeClock, timeLabel, toggleClock, type Clock, nextTurn, startTurn, type Turn } from "@/lib/live-turn";
import type { GuideDecompte } from "@/lib/validation/rules-guide";
import { ScoreSheetButton, ScoreSheetPanel, sheetApply } from "./score-sheet";
import { LiveTable } from "./live-table";
import { ScoreRankingPanel } from "./score-ranking-panel";
import { scoreRanking } from "./score-ranking";
import { LiveRounds } from "./live-rounds";
import { LiveHistory } from "./live-history";
import {
  beatsRecord,
  defaultMode,
  deltaTo,
  isStep,
  logEvent,
  soleLeader,
  STEP_CHOICES,
  undoLast,
  type ScoreEvent,
  type ScoreMode,
  type Step,
} from "@/lib/live-score";
import { PlayRulesButton, type PlayRules } from "./play-rules";
import { useWakeLock } from "./use-wake-lock";
import * as m from "motion/react-m";
import { useReducedMotion } from "motion/react";
import { INSTANT, PILL_SPRING } from "@/components/motion/springs";
import { useSwipeRelease } from "@/components/motion/use-swipe-release";
import { PlayerNameOptions, PlayerPicker } from "./player-picker";
import { addName, tableLines } from "@/lib/player-picks";
import type { PlayerPicks } from "@/server/players";
import { registerGriotteParty, abandonDraft } from "@/app/(owner)/parties/en-cours/griotte-actions";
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
  clock?: Clock;
  coopWon?: boolean;
  memory?: string;
  /** Identité du brouillon, conservée jusqu’à son enregistrement ou abandon. */
  liveDraftId?: string;
  /** Indicateur de liaison à Griotte, indépendant de l’identité. */
  griottePartyId?: string;
  /** Le journal des coups (live-score.ts). */
  events?: ScoreEvent[];
  /** Compteur, par manche, ou feuille du guide. */
  mode?: ScoreMode;
};

type Props = {
  gameId: string;
  gameName: string;
  initialDirection: ScoreDirection;
  suggestedNames: string[];
  /** Le carnet et les tablées récentes (getPlayerPicks). */
  picks: PlayerPicks;
  record: { playerName: string; score: number } | null;
  action: (gameId: string, input: unknown) => Promise<ActionResult>;
  /** Le décompte du guide des règles (catégories de points), s'il y en a un. */
  scoreSheet?: GuideDecompte | null;
  /** Les règles sous la main (fiches épinglées, étapes du tour), s'il y a un guide. */
  rules?: PlayRules | null;
  /** Ouverture volontaire depuis le bouton de reprise du hub, jamais depuis le sélecteur. */
  resumeRequested?: boolean;
  griotteEligible?: boolean;
};


const DIRECTION_OPTIONS = [
  { value: "HIGHEST", label: "Le plus" },
  { value: "LOWEST", label: "Le moins" },
  { value: "COOP", label: "Coopératif" },
] as const satisfies readonly { value: ScoreDirection; label: string }[];

/** Les pas du compteur. Le dernier choisi est retenu pour ce jeu. */
const STEP_OPTIONS = STEP_CHOICES.map((s) => ({ value: String(s), label: `+${s}` }));

const stepKey = (gameId: string) => `mpg:pas:${gameId}`;

/** Le pas retenu pour ce jeu (1 par défaut, ou si le stockage refuse). */
function readStep(gameId: string): Step {
  try {
    const saved = Number(window.localStorage.getItem(stepKey(gameId)));
    return isStep(saved) ? saved : 1;
  } catch {
    return 1;
  }
}

function writeStep(gameId: string, step: Step) {
  try {
    window.localStorage.setItem(stepKey(gameId), String(step));
  } catch {
    // Sans effet : le pas sera à refaire la prochaine fois.
  }
}

const MODE_OPTIONS = [
  { value: "compteur", label: "Compteur" },
  { value: "manches", label: "Par manche" },
  { value: "decompte", label: "Feuille du guide" },
] as const satisfies readonly { value: ScoreMode; label: string }[];

let keyCounter = 0;
const nextKey = () => `p${keyCounter++}`;
const blankLine = (): Line => ({ key: nextKey(), name: "", score: 0 });

// La même clé est lue par « Ta partie » dans le guide des règles, pour
// proposer le nombre de joueurs de la partie en cours.
const draftKey = liveDraftKey;

// crypto.randomUUID is unavailable on some local-network HTTP origins.
// getRandomValues is available there and still generates a secure UUID v4.
function newDraftId():string {
  const b=crypto.getRandomValues(new Uint8Array(16));
  b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
  const h=Array.from(b,v=>v.toString(16).padStart(2,"0")).join("");
  return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20);
}
const isDraftId=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const existingDraftId=(d:Draft)=>isDraftId(d.liveDraftId)?d.liveDraftId:isDraftId(d.griottePartyId)?d.griottePartyId:undefined;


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
    // La clé de stockage est propre au jeu. Un brouillon invalide doit
    // laisser la mise en place accessible sans être repris ni effacé.
    return parsed && ["HIGHEST", "LOWEST", "COOP"].includes(parsed.direction) &&
      Array.isArray(parsed.lines) && parsed.lines.length > 0 &&
      parsed.lines.every(l => l && typeof l.key === "string" && typeof l.name === "string" && Number.isFinite(l.score)) &&
      parsed.lines.some(l => l.name.trim()) && new Set(parsed.lines.map(l => l.key)).size === parsed.lines.length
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

function recapLabel(seconds: number, turn: Turn | null) {
  return timeLabel(seconds) + (turn ? " · " + turn.round + (turn.round > 1 ? " manches" : " manche") : "");
}

function LiveTime({ clock }: { clock: Clock }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (clock.since === null) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [clock.since]);
  return <span role="timer" aria-label="Temps de jeu" className="font-semibold tabular-nums">
    {timeLabel(Math.floor(elapsedMs(clock, now) / 1000))}
  </span>;
}

export function LivePlayForm({
  gameId,
  gameName,
  initialDirection,
  suggestedNames,
  picks,
  record,
  action,
  scoreSheet = null,
  rules = null,
  resumeRequested = false,
  griotteEligible = false,
}: Props) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const { onPointerDownCapture, canCommitSwipe } = useSwipeRelease();
  const [pending, startTransition] = useTransition();
  const [started, setStarted] = useState(false);
  const [sheet, setSheet] = useState<SheetValues>({});
  const [turn, setTurn] = useState<Turn | null>(null);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [liveDraftId,setLiveDraftId]=useState<string|null>(null);
  const [griottePartyId,setGriottePartyId]=useState<string|null>(null);
  const [griottePending,setGriottePending]=useState(false);
  const [keepAwake, setKeepAwake] = useState(true);
  const [clock, setClock] = useState<Clock>({ accumulated: 0, since: null });
  const [memory, setMemory] = useState("");
  const [direction, setDirection] = useState<ScoreDirection>(initialDirection);
  const [coopWon, setCoopWon] = useState(false);
  const [step, setStep] = useState<Step>(1);
  const [events, setEvents] = useState<ScoreEvent[]>([]);
  const [mode, setMode] = useState<ScoreMode>(() => defaultMode(scoreSheet != null));
  const [confirming, setConfirming] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [wasRunningAtEnd, setWasRunningAtEnd] = useState(false);
  const saveLock = useRef(false);
  const mayCreateDraft = useRef(false);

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
  const resumeAttempted = useRef(false);

  const resumeDraft = useCallback((saved: Draft) => {
    // Adopt a pre-H17 draft once. Read current storage at the moment of
    // resumption (another tab may already have adopted the same old draft).
    let resumed=saved;
    const current=parseDraft(readRawDraft(gameId));
    if(!current||current.startedAt!==saved.startedAt||(existingDraftId(saved)&&existingDraftId(current)&&existingDraftId(saved)!==existingDraftId(current))){
      toast.error("Ce brouillon a changé dans un autre onglet. Recharge la page.");return;
    }
    mayCreateDraft.current=false;
    if(current&&current.startedAt===saved.startedAt&&existingDraftId(current))resumed={...saved,liveDraftId:existingDraftId(current),griottePartyId:current.griottePartyId??saved.griottePartyId};
    const id=existingDraftId(resumed)??newDraftId();
    const timestamp=resumed.startedAt??new Date().toISOString();
    if(!existingDraftId(resumed)||!resumed.liveDraftId||!resumed.startedAt){
      try{window.localStorage.setItem(draftKey(gameId),JSON.stringify({...resumed,startedAt:timestamp,liveDraftId:id} satisfies Draft));}
      catch{toast.error("Impossible de conserver l’identité du brouillon. Réessaie.");return;}
    }
    saved=resumed;
    resumeAttempted.current = true;
    setLiveDraftId(id);
    setLines(saved.lines);
    setDirection(saved.direction);
    setSheet(saved.sheet ?? {});
    const validTurn = saved.turn && Number.isFinite(saved.turn.index) && Number.isFinite(saved.turn.first) && Number.isFinite(saved.turn.round) ? saved.turn : null;
    setTurn(clampTurn(validTurn, saved.lines.filter(l => l.name.trim()).length) ?? startTurn(0));
    setStartedAt(timestamp);
    setGriottePartyId(typeof saved.griottePartyId==="string"?saved.griottePartyId:null);
    setEvents(Array.isArray(saved.events) ? saved.events : []);
    if (saved.mode && MODE_OPTIONS.some(o => o.value === saved.mode) && (saved.mode !== "decompte" || scoreSheet)) setMode(saved.mode);
    setStep(readStep(gameId));
    setClock(resumeClock(saved.clock, saved.startedAt, Date.now()));
    setMemory(saved.memory ?? "");
    setCoopWon(saved.coopWon ?? false);
    setStarted(true);
  }, [gameId, scoreSheet]);

  useEffect(() => {
    if (!resumeRequested || !showResume || !draft || resumeAttempted.current) return;
    // Le clic « Reprendre la partie » dans Jouer est déjà un accord de
    // reprise. Attendre l'hydratation pour ne pas créer de brouillon ni
    // écraser une partie si la clé n'existe plus sur cet appareil.
    const id = window.setTimeout(() => {
      if (!resumeAttempted.current) resumeDraft(draft);
    }, 0);
    return () => window.clearTimeout(id);
  }, [resumeRequested, showResume, draft, resumeDraft]);

  // Le podium affiché après l'enregistrement (PlayPodium), figé au moment
  // de l'envoi.
  const [podium, setPodium] = useState<{
    players: PodiumPlayer[];
    sentence: string;
    newRecord: boolean;
    recap: string;
  } | null>(null);

  // Sauvegarde à chaque changement, une fois la partie lancée.
  useEffect(() => {
    if (!started || podium || !liveDraftId) return;
    try {
      const current=parseDraft(readRawDraft(gameId));
      if((!current&&!mayCreateDraft.current)||(current&&existingDraftId(current)&&existingDraftId(current)!==liveDraftId))return;
      const linked= current&&existingDraftId(current)===liveDraftId?current.griottePartyId:undefined;
      window.localStorage.setItem(
        draftKey(gameId),
        JSON.stringify({
          direction,
          lines,
          sheet,
          turn,
          startedAt: startedAt ?? undefined,
          liveDraftId,
          griottePartyId: griottePartyId ?? linked ?? undefined,
          clock, coopWon, memory,
          events,
          mode,
        } satisfies Draft),
      );
      mayCreateDraft.current=false;
    } catch {
      toast.error("Sauvegarde locale impossible. Garde cet écran ouvert.", { id: "live-storage" });
    }
  }, [started, gameId, direction, lines, sheet, turn, startedAt, events, mode, clock, coopWon, memory, podium, griottePartyId, liveDraftId]);

  // L'écran reste allumé pendant la partie (jusqu'au podium).
  const { supported: canKeepAwake } = useWakeLock(started && !podium && keepAwake && clock.since !== null);

  const clearDraft = useCallback((expectedId?:string|null) => {
    try {
      const current=parseDraft(readRawDraft(gameId));
      if(expectedId&&current&&existingDraftId(current)!==expectedId)return;
      window.localStorage.removeItem(draftKey(gameId));
    } catch {
      // Sans effet si le stockage est indisponible.
    }
  }, [gameId]);

  const entries = useMemo(
    () => lines.filter(l => l.name.trim()).map((l) => ({ playerId: l.key, score: l.score, name: l.name })),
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

  const rankByKey = useMemo(
    () => new Map(scoreRanking(entries, direction).map(e => [e.playerId, e.rank])),
    [entries, direction],
  );

  const sentence = useMemo(() => {
    const names = new Map(
      entries.filter((e) => e.name.trim()).map((e) => [e.playerId, e.name.trim()]),
    );
    const top = ranked.find((e) => winners.has(e.playerId))?.score ?? null;
    return resultSentence([...winners], names, top, direction);
  }, [entries, ranked, winners, direction]);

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

  const sheetPlayers = named.map((l) => ({ key: l.key, name: l.name.trim() }));
  const leader = soleLeader(
    named.map((l) => ({ key: l.key, score: l.score })),
    direction === "LOWEST",
  );
  const modeOptions = MODE_OPTIONS.filter((o) => o.value !== "decompte" || scoreSheet != null);

  /** Un coup : la ligne avance, le journal le retient (manche du tour en cours). */
  function bump(key: string, delta: number, round = turn?.round ?? 1) {
    if (delta === 0) return;
    setLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, score: l.score + delta } : l)),
    );
    setEvents((prev) => logEvent(prev, { key, delta, round }));
  }

  /** Un total tapé, ou reporté de la feuille : l'écart devient un coup. */
  function setScores(totals: Record<string, number>) {
    for (const l of lines) {
      if (l.key in totals) bump(l.key, deltaTo(l.score, totals[l.key]));
    }
  }

  function undo() {
    const { events: rest, undone } = undoLast(events);
    if (!undone) return;
    setEvents(rest);
    setLines((prev) =>
      prev.map((l) => (l.key === undone.key ? { ...l, score: l.score - undone.delta } : l)),
    );
  }

  /** La revanche, après le podium : mêmes joueurs, scores à zéro. */
  function rematch() {
    saveLock.current = false;
    setPodium(null);
    setConfirming(false);
    setLines((prev) => prev.map((l) => ({ ...l, score: 0 })));
    setEvents([]);
    setSheet({});
    setCoopWon(false);
    setTurn(startTurn(0));
    setStartedAt(new Date().toISOString());
    setGriottePartyId(null);
    mayCreateDraft.current=true;
    setLiveDraftId(newDraftId());
    setClock({ accumulated: 0, since: Date.now() });
    setMemory("");
  }

  async function openGriotte(){
    if(!griotteEligible||griottePending||!startedAt||!liveDraftId)return;
    const id=liveDraftId;
    // Persist the exact local draft before requesting a server identity, so a
    // lost response or immediate navigation can be retried with the same ID.
    try{
      const current=parseDraft(readRawDraft(gameId));
      if(!current||existingDraftId(current)!==id){toast.error("Un autre brouillon est actif. Recharge la page.");return;}
      window.localStorage.setItem(draftKey(gameId),JSON.stringify({direction,lines,sheet,turn,startedAt,clock,coopWon,memory,events,mode,liveDraftId:id,griottePartyId:id} satisfies Draft));
    }
    catch{toast.error("Impossible de sauvegarder le lien de la partie sur cet appareil.");return;}
    setGriottePartyId(id);setGriottePending(true);
    try{
      const r=await registerGriotteParty({id,gameId,startedAt,roster:playerNames});
      if(!r.ok){if(!griottePartyId)setGriottePartyId(null);toast.error(r.error);return;}
      router.push(`/griotte/arbitrer?party=${r.partyId}`);
    }catch{toast.error("Connexion incertaine. Réessaie d’ouvrir Griotte avant de terminer la partie.");}
    finally{setGriottePending(false);}
  }

  function reviewFinish() {
    if(griottePending)return;
    // Le temps de jeu s'arrête pendant la vérification, pas quand le
    // serveur a fini d'enregistrer. En revenant à la table, on retrouve
    // l'état précédent du chrono (pause ou lecture).
    const running = clock.since !== null;
    setWasRunningAtEnd(running);
    if (running) setClock(toggleClock(clock, Date.now()));
    setSaveError("");
    setConfirming(true);
  }

  function cancelFinish() {
    if (saveLock.current) return;
    if (wasRunningAtEnd && clock.since === null) setClock(toggleClock(clock, Date.now()));
    setConfirming(false);
  }

  function finish() {
    if (saveLock.current||griottePending||!liveDraftId) return;
    const filled = lines.filter((l) => l.name.trim() !== "");
    if (filled.length === 0) {
      toast.error("Ajoute au moins un joueur.");
      return;
    }
    const seconds = Math.floor(elapsedMs(clock, Date.now()) / 1000);
    saveLock.current = true;
    setSaveError("");
    startTransition(async () => {
      const result = await action(gameId, {
        playedAt: startedAt ?? new Date().toISOString(),
        liveDraftId,
        durationSeconds: seconds,
        roundCount: turn?.round,
        memory,
        context: "MAISON",
        scoreDirection: direction,
        coopWon,
        lines: filled.map((l) => ({
          name: l.name.trim(),
          score: String(l.score),
        })),
      }).catch(() => ({ ok: false as const, error: "Enregistrement incertain. Vérifie le carnet avant de réessayer." }));
      if (!result.ok) {
        saveLock.current = false;
        setSaveError(result.error);
        toast.error(result.error);
        return;
      }
      clearDraft(liveDraftId);
      // Une partie à scores : le podium d'abord, le carnet ensuite.
      const players = podiumPlayers();
      if (players) {
        setClock({ accumulated: seconds * 1000, since: null });
        const best = players.find((p) => p.winner)?.score ?? null;
        const record_ = beatsRecord(best, record?.score ?? null, direction === "LOWEST");
        setPodium({ players, sentence, newRecord: record_, recap: recapLabel(seconds, turn) });
        return;
      }
      toast.success(sentence + " · " + recapLabel(seconds, turn));
      goToHistory();
    });
  }

  // ─── Mise en place : qui joue ? ───────────────────────────────────────
  if (!started) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        {showResume && draft ? (
          <div className="space-y-3 rounded-xl border border-success bg-card p-4">
            <p className="text-xs font-semibold tracking-wider text-success uppercase">Une partie est en cours</p>
            <p className="text-sm">Manche {draft.turn?.round ?? 1}{draft.clock?.since === null && " · Chrono en pause"}</p>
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
                disabled={griottePending}
                onClick={async () => {
                  const id=existingDraftId(draft);
                  if(id&&draft.startedAt){
                    setGriottePending(true);
                    try{const r=await abandonDraft({id,gameId,startedAt:draft.startedAt,roster:draft.lines.map(l=>l.name.trim()).filter(Boolean)});if(!r.ok){toast.error(r.error);return;}}
                    catch{toast.error("Impossible de clôturer l’ancienne partie liée.");return;}
                    finally{setGriottePending(false);}
                  }
                  resumeAttempted.current = true;
                  clearDraft(id);
                  setDraftDismissed(true);
                }}
              >
                Recommencer
              </Button>
              <Button
                type="button"
                className="flex-1"
                onClick={() => resumeDraft(draft)}
              >
                Reprendre
              </Button>
            </div>
          </div>
        ) : null}

        <fieldset className="min-w-0 space-y-2 rounded-xl border bg-card p-4">
          <legend className="px-1 text-sm font-semibold">
            Comment on gagne à {gameName} ?
          </legend>
          <ChoiceGroup
            label={`Comment on gagne à ${gameName} ?`}
            value={direction}
            options={DIRECTION_OPTIONS}
            onChange={setDirection}
            itemClassName="h-auto min-w-0 px-1.5 whitespace-normal break-words"
          />
          <p className="text-xs text-muted-foreground">
            {SCORE_DIRECTION_LABELS[direction]}
          </p>
        </fieldset>

        <AnimatedList
          collapse
          className="overflow-hidden rounded-xl border bg-card"
          itemClassName="border-b last:border-b-0"
        >
          {lines.map((line) => (
            <div key={line.key} className="flex min-w-0 items-center gap-2 p-2">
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
                list="mpg-carnet"
                autoComplete="off"
                className="h-11 min-w-0 border-0 bg-transparent text-base shadow-none focus-visible:ring-1"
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
        <PlayerNameOptions id="mpg-carnet" known={picks.known} />

        <PlayerPicker
          known={picks.known}
          tables={picks.tables}
          current={lines.map((l) => l.name)}
          onAdd={(name) => setLines((prev) => addName(prev, name, blankLine))}
          onUseTable={(names) => setLines(tableLines(names, blankLine))}
        />

        <Button
          type="button"
          variant="outline"
          onClick={() => setLines((prev) => [...prev, blankLine()])}
        >
          <Plus />
          Ajouter un joueur
        </Button>

        <WhoStarts names={playerNames} />

        <Button
          type="button"
          size="lg"
          className="w-full text-base"
          disabled={showResume||lines.every((l) => l.name.trim() === "")}
          onClick={() => {
            setStartedAt(new Date().toISOString());
            setGriottePartyId(null);
            mayCreateDraft.current=true;
            setLiveDraftId(newDraftId());
            setClock({ accumulated: 0, since: Date.now() });
            setTurn(startTurn(0));
            setEvents([]);
            setStep(readStep(gameId));
            setStarted(true);
          }}
        >
          C&apos;est parti
        </Button>
      </div>
    );
  }

  // ─── Résultat : le formulaire ne reste pas actionnable derrière le podium.
  if (podium) {
    return (
      <PlayPodium
        gameName={gameName}
        players={podium.players}
        sentence={podium.sentence}
        newRecord={podium.newRecord}
        recap={podium.recap}
        onDone={goToHistory}
        onRematch={rematch}
      />
    );
  }

  // ─── Vérification avant l'écriture : une seule action d'enregistrement.
  if (confirming) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <section className="space-y-2 rounded-xl border bg-card p-4" aria-label="Vérifier la partie">
          <h2 className="font-heading text-xl font-bold">Vérifier le résultat</h2>
          <p className="text-sm text-muted-foreground">Le chrono est en pause. Vérifie les scores avant d&apos;enregistrer.</p>
          <p className="flex items-center gap-2 font-semibold tabular-nums"><Clock3 className="size-4" />{recapLabel(Math.floor(clock.accumulated / 1000), turn)}</p>
          <p className="break-words font-semibold">{sentence}</p>
        </section>
        <ScoreRankingPanel entries={entries} direction={direction} coopWon={coopWon} always provisional={false} />
        {direction === "COOP" ? (
          <ul className="divide-y rounded-xl border bg-card">
            {named.map(l => <li key={l.key} className="flex min-w-0 items-center gap-2 px-4 py-3"><PlayerAvatar name={l.name} size={36} /><span className="min-w-0 flex-1 font-semibold break-words">{l.name}</span><span className="font-semibold tabular-nums">{l.score}</span></li>)}
          </ul>
        ) : null}
        <label className="block text-sm font-medium">Souvenir de la partie
          <textarea maxLength={400} value={memory} onChange={e => setMemory(e.target.value)}
            disabled={pending} placeholder="Une action mémorable…" className="mt-1 block w-full rounded-xl border bg-card p-3 text-base" />
        </label>
        {saveError ? <p role="alert" className="font-medium text-destructive">{saveError}</p> : null}
        <p className="text-sm text-muted-foreground">On enregistre la partie&nbsp;?</p>
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="outline" className="min-h-12" disabled={pending} onClick={cancelFinish}>
            <RotateCcw /> On continue
          </Button>
          <Button type="button" className="min-h-12" disabled={pending} onClick={finish}>
            {pending ? <Loader2 className="animate-spin" /> : <Check />} Enregistrer
          </Button>
        </div>
      </div>
    );
  }

  // ─── En partie : le compteur ──────────────────────────────────────────
  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] xl:items-start">
      <div className="min-w-0 xl:col-start-1 xl:row-start-1">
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
          onPointerDownCapture={onPointerDownCapture}
          onDragEnd={(event, info) => {
            if (!canCommitSwipe(event)) return;
            if (info.offset.x < -60 || info.velocity.x < -400) {
              setTurn((t) => (t ? nextTurn(t, named.length) : t));
            }
          }}
          className="[touch-action:pan-y_pinch-zoom]! flex min-w-0 flex-col gap-3 rounded-xl border border-success bg-card p-3 sm:p-4"
        >
          <div className="flex min-w-0 items-center gap-2">
            <PlayerAvatar name={named[turn.index].name} size={32} />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase sm:text-xs">
                Manche {turn.round}
                · Tour {((turn.index - turn.first + named.length) % named.length) + 1} / {named.length}
              </p>
              {/* Le prénom suivant arrive par la droite (nouvelle clé à chaque tour). */}
              <div aria-live="polite" className="overflow-hidden">
                <m.p
                  key={`${turn.round}-${turn.index}`}
                  initial={reduce ? false : { x: 12, opacity: 1 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={reduce ? INSTANT : PILL_SPRING}
                  className="font-heading text-lg font-extrabold break-words sm:text-xl"
                >
                  C&apos;est à {named[turn.index].name}
                </m.p>
              </div>
            </div>
            {named.length > 1 ? (
              <Button
                type="button"
                onClick={() => setTurn((t) => (t ? nextTurn(t, named.length) : t))}
                className="h-12 shrink-0 px-2 sm:px-3"
              >
                Suivant
                <ChevronRight className="hidden sm:block" />
              </Button>
            ) : null}
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1 border-t pt-2 sm:gap-2" onPointerDown={e => e.stopPropagation()}>
            <Button type="button" variant="outline" className="min-h-11 px-1 text-xs disabled:opacity-40 sm:px-3 sm:text-sm"
              disabled={turn.round === 1 && turn.index === turn.first}
              onClick={() => setTurn(previousTurn(turn, named.length))}>Précédent</Button>
            <LiveTime clock={clock} />
            <Button type="button" variant="outline" className="min-h-11 px-1 text-xs sm:px-3 sm:text-sm"
              onClick={() => setClock(toggleClock(clock, Date.now()))}>
              {clock.since === null ? "Relancer" : "Pause"}
            </Button>
          </div>
          {turn.round === 1 && turn.index === turn.first && named.length > 1 ? (
            <div role="group" aria-label="Premier joueur" className="flex flex-wrap items-center gap-1.5 text-sm">
              <span className="text-muted-foreground">Premier joueur&nbsp;:</span>
              {named.map((l, i) => (
                <button
                  key={l.key}
                  type="button"
                  aria-pressed={i === turn.first}
                  onClick={() => setTurn(startTurn(i))}
                  className={cn(
                    "min-h-11 max-w-full rounded-lg border px-3 font-medium transition break-words",
                    i === turn.first
                      ? "border-primary bg-accent text-accent-foreground"
                      : "border-field hover:bg-muted",
                  )}
                >
                  {l.name}
                </button>
              ))}
              <WhoStarts names={playerNames} variant="ghost" size="sm" className="min-h-11 whitespace-normal break-words" />
            </div>
          ) : null}
        </m.section>
      ) : (
        <WhoStarts names={playerNames} variant="ghost" size="sm" className="min-h-11 self-end" />
      )}

      </div>
      <aside className={cn("min-w-0 flex-col gap-3 xl:col-start-2 xl:row-start-1 xl:row-span-2 xl:flex", griotteEligible || rules || (scoreSheet && direction !== "COOP" && mode !== "decompte") || canKeepAwake ? "flex" : "hidden")}>
        <ScoreRankingPanel entries={entries} direction={direction} coopWon={coopWon} />
      {/* Les outils de la table : les règles, la feuille de score du
          guide, l'écran gardé allumé. */}
      {griotteEligible || rules || (scoreSheet && direction !== "COOP" && mode !== "decompte") || canKeepAwake ? (
        <section aria-label="Outils de table" className="flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-3">
          <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Outils de table</h2>
          <div className="grid grid-cols-1 gap-2 empty:hidden sm:grid-cols-2 xl:grid-cols-1">
            {griotteEligible?<Button type="button" variant="outline" disabled={griottePending} onClick={openGriotte}>{griottePending?"Ouverture…":"Arbitrer cette partie avec Griotte"}</Button>:null}
            {rules ? <PlayRulesButton rules={rules} /> : null}
            {scoreSheet && direction !== "COOP" && mode !== "decompte" ? (
              <ScoreSheetButton
                categories={scoreSheet}
                players={sheetPlayers}
                values={sheet}
                onValuesChange={setSheet}
                onApply={setScores}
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
        </section>
      ) : null}
      </aside>
      <div className="flex min-w-0 flex-col gap-4 xl:col-start-1 xl:row-start-2">
      {/* Comment on compte : au fil des coups, manche par manche, ou avec
          la feuille du guide (décompte final). Pas en coopératif. */}
      {direction !== "COOP" ? (
        <ChoiceGroup
          label="Comment on compte ?"
          value={mode}
          options={modeOptions}
          onChange={(v) => setMode(v as ScoreMode)}
          className="min-w-0"
          itemClassName="h-auto min-w-0 px-1.5 whitespace-normal break-words"
        />
      ) : null}

      <div className="flex min-w-0 flex-col gap-2">
        <h2 className="font-heading text-xl font-bold">Scores de la table</h2>
      {direction !== "COOP" && mode === "compteur" ? (
        <fieldset className="min-w-0 space-y-1">
          {/* « Pas d'incrément » se lisait « aucun incrément » : en
              français, « pas » est autant la négation que la mesure. */}
          <legend className="pb-1 text-sm text-muted-foreground">
            Combien de points à la fois&nbsp;?
          </legend>
          <ChoiceGroup
            label="Combien de points à la fois ?"
            value={String(step)}
            options={STEP_OPTIONS}
            className="grid-cols-5 gap-1"
            itemClassName="min-w-0 px-1"
            onChange={(v) => {
              const next = Number(v);
              if (!isStep(next)) return;
              setStep(next);
              writeStep(gameId, next);
            }}
          />
        </fieldset>
      ) : null}
      </div>

      <LiveTable
        lines={lines}
        leader={direction === "COOP" ? null : leader}
        rankByKey={rankByKey}
        turnKey={turn ? (named[turn.index]?.key ?? null) : null}
        step={step}
        showButtons={direction !== "COOP" && mode === "compteur"}
        showRank={direction !== "COOP"}
        onBump={(key, delta) => bump(key, delta)}
        onSet={(key, value) => setScores({ [key]: value })}
      />

      {direction !== "COOP" && mode === "manches" ? (
        <LiveRounds
          lines={named}
          events={events}
          currentRound={turn?.round ?? 1}
          onSetCell={(key, round, shown, typed) => bump(key, deltaTo(shown, typed), round)}
          onNextRound={() =>
            setTurn((t) => (t ? { ...t, index: t.first, round: t.round + 1 } : startTurn(0)))
          }
        />
      ) : null}

      {scoreSheet && direction !== "COOP" && mode === "decompte" ? (
        <section aria-label="Feuille de score" className="flex flex-col gap-3 rounded-2xl bg-card p-3 shadow-paper">
          <ScoreSheetPanel categories={scoreSheet} players={sheetPlayers} values={sheet} onValuesChange={setSheet} />
          <Button type="button" className="h-12" onClick={() => setScores(sheetApply(scoreSheet, sheetPlayers, sheet))}>
            Reporter les totaux
          </Button>
        </section>
      ) : null}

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

      {direction !== "COOP" ? <LiveHistory lines={named} events={events} onUndo={undo} /> : null}

      {record && direction !== "COOP" ? (
        <p className="rounded-lg border border-dashed bg-muted/30 px-4 py-2 text-center text-sm text-muted-foreground">
          Record à battre — {record.playerName}, {record.score} pts
        </p>
      ) : null}

      <Button
          type="button"
          size="lg"
          className="w-full text-base"
          onClick={reviewFinish}
        >
          Terminer la partie
        </Button>
      <p className="text-center text-xs text-muted-foreground">Le brouillon reste sur cet appareil jusqu’à l’enregistrement.</p>
      </div>
    </div>
  );
}
