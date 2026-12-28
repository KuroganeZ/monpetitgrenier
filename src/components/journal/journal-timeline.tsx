"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronRight, Play, Trophy } from "lucide-react";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { DeletePlayButton, type DeletePlayAction } from "@/components/game/game-play-controls";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { buttonVariants } from "@/components/ui/button";
import { formatFullDate, formatTicketParts } from "@/lib/format-date";
import { timeLabel } from "@/lib/live-turn";
import { groupPlaysByMonth, journalResult, JOURNAL_CONTEXTS, type JournalPlay } from "@/lib/play-journal";
import { cn } from "@/lib/utils";

const desktop = "(min-width: 1024px)";
const subscribe = (fn: () => void) => {
  const media = window.matchMedia(desktop);
  media.addEventListener("change", fn);
  return () => media.removeEventListener("change", fn);
};
const getSnapshot = () => window.matchMedia(desktop).matches;
const getServerSnapshot = () => true;

function Cover({ p, large = false }: { p: JournalPlay; large?: boolean }) {
  return (
    <span className={cn("relative shrink-0 overflow-hidden rounded-lg border bg-muted", large ? "size-[4.5rem]" : "size-10 sm:size-12")}>
      {p.imageUrl || p.thumbnailUrl
        ? <GameImage imageUrl={p.imageUrl} thumbnailUrl={p.thumbnailUrl} sizes={large ? "72px" : "48px"} fit="contain" />
        : <GamePlaceholder name={p.gameName} size="sm" className="size-full" />}
    </span>
  );
}

function PlayDetail({ p, action, dialog = false }: { p: JournalPlay; action: DeletePlayAction; dialog?: boolean }) {
  const destination = p.outside ? "/history?jeu=" + encodeURIComponent(p.gameId) : `/library/${p.gameId}?onglet=parties`;
  const result = journalResult(p.scores);
  const count = p.playersCount ?? (p.scores.length || null);
  return (
    <div className="min-w-0 space-y-4" data-journal-detail={p.id}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-md bg-secondary px-2 py-1 text-[11px] font-bold tracking-wide uppercase">Partie enregistrée</span>
        <span className="text-xs text-muted-foreground">{formatFullDate(p.playedAt)}</span>
      </div>
      <div className="flex items-center gap-4">
        <Cover p={p} large />
        <div className="min-w-0">
          {dialog
            ? <h3 className="font-heading text-xl leading-tight font-extrabold wrap-anywhere">{p.gameName}</h3>
            : <h2 className="font-heading text-xl leading-tight font-extrabold wrap-anywhere">{p.gameName}</h2>}
          <p className="mt-1 text-sm text-muted-foreground wrap-anywhere">
            {p.night?.title ?? JOURNAL_CONTEXTS[p.context]}{p.outside && " · Hors collection"}
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        <div className="min-w-0 rounded-lg border p-3">
          <dt className="text-xs text-muted-foreground">Temps de jeu</dt>
          <dd className="mt-1 font-heading text-lg font-bold tabular-nums">{p.durationSeconds === null ? "—" : timeLabel(p.durationSeconds)}</dd>
        </div>
        <div className="min-w-0 rounded-lg border p-3">
          <dt className="text-xs text-muted-foreground">À table</dt>
          <dd className="mt-1 font-heading text-lg font-bold tabular-nums">{count ?? "—"}</dd>
          {p.roundCount !== null && <span className="text-xs text-muted-foreground">{p.roundCount} manche{p.roundCount > 1 ? "s" : ""}</span>}
        </div>
      </dl>
      <section aria-label="Résultat">
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-heading font-extrabold">Résultat</h3>
          <p className="max-w-full text-xs font-semibold text-teal wrap-anywhere">{result}</p>
        </div>
        {p.scores.length ? (
          <ul className="divide-y">
            {p.scores.map(s => (
              <li key={s.player.name} className="flex min-h-12 items-center gap-2 py-2">
                <PlayerAvatar name={s.player.name} size={28} plain />
                <span className="min-w-0 flex-1 font-semibold wrap-anywhere">{s.player.name}</span>
                {s.won && <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-teal"><Trophy className="size-3.5" aria-hidden /> Victoire</span>}
                <span className="min-w-8 text-right font-heading font-bold tabular-nums">{s.score ?? "—"}</span>
              </li>
            ))}
          </ul>
        ) : <p className="py-2 text-sm text-muted-foreground">Aucun score enregistré.</p>}
      </section>
      {p.memory && <blockquote className="rounded-r-lg border-l-[3px] border-mustard-500 bg-secondary p-3 text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">
        <span className="mb-1 block text-xs font-bold tracking-wider text-muted-foreground uppercase">Souvenir</span>{p.memory}
      </blockquote>}
      <div className="flex flex-wrap gap-2">
        <Link href={`/parties/nouvelle?jeu=${encodeURIComponent(p.gameId)}`} className={buttonVariants()}>
          <Play className="size-4" aria-hidden /> Rejouer
        </Link>
        {p.night
          ? <Link href={`/nights/${p.night.id}`} className={buttonVariants({ variant: "outline" })}>Voir la soirée</Link>
          : null}
        <Link href={destination} className={buttonVariants({ variant: "outline" })}>{p.outside ? "Toutes ses parties" : "Fiche du jeu"}</Link>
        {p.outside && <Link className={buttonVariants({ variant: "outline" })} href={"/listes?liste=achats&q=" + encodeURIComponent(p.gameName)}>J’ai acheté ce jeu</Link>}
        {p.attached && <Link className={buttonVariants({ variant: "outline" })} href="/listes?liste=achats">Partie rattachée · Gérer</Link>}
      </div>
      {p.outside && <details className="rounded-lg border px-3 text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium text-muted-foreground">Retirer du journal</summary>
        <div className="flex items-center justify-between gap-2 border-t py-2">Supprimer cette partie et ses scores ?
          <span className="[&>button]:min-h-11 [&>button]:min-w-11"><DeletePlayButton playId={p.id} gameId={p.gameId} action={action} /></span>
        </div>
      </details>}
    </div>
  );
}

export function JournalTimeline({ plays, focusId, action }: { plays: JournalPlay[]; focusId?: string; action: DeletePlayAction }) {
  const isDesktop = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [selectedId, setSelectedId] = useState(focusId ?? plays[0]?.id ?? "");
  const [dialogId, setDialogId] = useState(focusId ?? "");
  const [dialogOpen, setDialogOpen] = useState(Boolean(focusId));
  const trigger = useRef<HTMLButtonElement | null>(null);
  const dialogTitle = useRef<HTMLHeadingElement | null>(null);
  const selected = plays.find(p => p.id === selectedId) ?? plays[0];
  const mobilePlay = plays.find(p => p.id === dialogId);
  const months = groupPlaysByMonth(plays);
  // L'URL d'une partie commune mène au bon feuillet, même sur mobile.
  // La disparition d'une partie (suppression) fait refermer le panneau sans
  // mettre le focus sur un élément retiré.
  useEffect(() => {
    if (!focusId || !isDesktop) return;
    document.getElementById("partie-" + focusId)?.scrollIntoView({ block: "nearest" });
  }, [focusId, isDesktop]);

  if (!selected) return null;
  return (
    <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(19rem,0.9fr)]" data-journal-timeline>
      <div className="min-w-0 space-y-5">
        {months.map(month => (
          <section key={month.key} aria-label={month.label}>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h2 className="font-heading text-lg font-extrabold">{month.label}</h2>
              <p className="text-xs text-muted-foreground">{month.plays.length} partie{month.plays.length > 1 ? "s" : ""}</p>
            </div>
            <ul className="grid gap-2">
              {month.plays.map(p => {
                const day = formatTicketParts(p.playedAt);
                const active = isDesktop ? p.id === selected.id : dialogOpen && p.id === dialogId;
                const current = p.id === focusId;
                return (
                  <li id={"partie-" + p.id} key={p.id} aria-current={current ? "location" : undefined}
                    className="min-w-0 scroll-mt-24">
                    <button type="button" aria-pressed={active} data-journal-play={p.id}
                      aria-label={`Détail : ${p.gameName}, ${formatFullDate(p.playedAt)}`}
                      onClick={e => {
                        trigger.current = e.currentTarget;
                        setSelectedId(p.id);
                        if (!isDesktop) { setDialogId(p.id); setDialogOpen(true); }
                      }}
                      className={cn("grid min-h-[4.75rem] w-full grid-cols-[1.65rem_2.5rem_minmax(0,1fr)_0.75rem] items-center gap-2 rounded-xl border bg-card p-2 text-left sm:grid-cols-[2.5rem_3rem_minmax(0,1fr)_minmax(0,6.5rem)_1rem] sm:gap-3 sm:p-3 hover:border-primary",
                        active && "border-primary bg-accent", current && "ring-2 ring-ring")}>
                      <span className="grid justify-items-center text-primary">
                        <span className="font-display text-3xl leading-none font-bold tabular-nums">{day.day}</span>
                        <span className="text-[10px] leading-normal font-bold text-muted-foreground uppercase">{day.weekday.replace(".", "")}</span>
                      </span>
                      <Cover p={p} />
                      <span className="grid min-w-0 gap-1">
                        <span className="font-heading leading-snug font-bold wrap-anywhere">{p.gameName}</span>
                        <span className="text-xs leading-snug text-muted-foreground wrap-anywhere">
                          {p.night?.title ?? JOURNAL_CONTEXTS[p.context]}
                          {p.durationSeconds !== null && " · " + timeLabel(p.durationSeconds)}
                          {p.outside && " · Hors collection"}{p.memory && " · Souvenir"}
                        </span>
                        <span className="text-xs font-semibold text-teal wrap-anywhere sm:hidden">{journalResult(p.scores)}</span>
                      </span>
                      <span className="hidden text-right text-xs font-semibold text-teal wrap-anywhere sm:block">{journalResult(p.scores)}</span>
                      <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {isDesktop ? (
        <aside aria-label="Détail de la partie" className="hidden min-w-0 rounded-xl border bg-card p-4 lg:block lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto xl:p-5">
          <PlayDetail key={selected.id} p={selected} action={action} />
        </aside>
      ) : (
        <Dialog open={dialogOpen && !!mobilePlay} onOpenChange={setDialogOpen}>
          {mobilePlay && <DialogContent className="max-h-[calc(100dvh-1rem)] max-w-[calc(100%-1rem)] gap-3 p-3 sm:max-w-lg sm:p-5"
            initialFocus={dialogTitle} finalFocus={() => trigger.current?.isConnected ? trigger.current : (document.getElementById("partie-" + dialogId)?.querySelector("button") ?? document.querySelector<HTMLButtonElement>("[data-journal-play]"))}>
            <DialogHeader className="pr-10">
              <DialogTitle ref={dialogTitle} tabIndex={-1}>Détail de la partie</DialogTitle>
            </DialogHeader>
            <PlayDetail key={mobilePlay.id} p={mobilePlay} action={action} dialog />
          </DialogContent>}
        </Dialog>
      )}
    </div>
  );
}
