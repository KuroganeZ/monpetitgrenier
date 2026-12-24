// La barre de contexte de partie, en haut du guide : combien de joueurs,
// quel mode, quels modules sortis de la boîte.
//
// Repliée, elle tient sur une ligne (« Ma partie : 3 joueurs · Solo ») ;
// dépliée, des pastilles à toucher. Chaque choix s'enregistre dans un
// cookie propre à ce guide (son adresse), puis la page se recalcule côté
// serveur : les fiches et blocs qui ne s'appliquent pas sont grisés,
// avec ce qu'il leur faudrait (cf. lib/rules-guide/context.ts). Rien n'est
// jamais caché.
//
// Elle porte aussi la feuille « Ta partie » (guide-setup-sheet.tsx), qui
// s'ouvre sur demande (?regler=1 ou premier réglage depuis la barre).

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Loader2, SlidersHorizontal, X } from "lucide-react";
import {
  contextSummary,
  isContextActive,
  modeLabel,
  NO_CONTEXT,
  type ContextOptions,
  type GuideContext,
} from "@/lib/rules-guide/context";
import { cn } from "@/lib/utils";
import { writeContextCookie } from "./guide-context-cookie";
import { GuideSetupSheet } from "./guide-setup-sheet";
import type { PartyHint } from "@/lib/rules-guide/party-hint";

/** Retire ?regler=1 de l'adresse, sans recharger : la feuille ne revient pas au rechargement. */
function dropSetupParam() {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("regler")) return;
    url.searchParams.delete("regler");
    window.history.replaceState(window.history.state, "", url);
  } catch {
    // Sans conséquence : la feuille se rouvrirait seulement au rechargement.
  }
}

export function GuideContextBar({
  base,
  options,
  initial,
  neverSet,
  askSetup,
  partyHint,
  liveGameId,
  compact = false,
  iconOnly = false,
}: {
  /** Adresse du guide : le chemin du cookie. */
  base: string;
  options: ContextOptions;
  initial: GuideContext;
  /** La partie n'a jamais été réglée pour ce guide (pas de cookie). */
  neverSet: boolean;
  /** Ouvrir « Ta partie » dès l'arrivée. */
  askSetup: boolean;
  /** Le nombre de joueurs suggéré par la soirée, s'il y en a une. */
  partyHint: PartyHint | null;
  /** Le jeu, pour lire une partie en cours sur ce téléphone. */
  liveGameId?: string;
  compact?: boolean;
  iconOnly?: boolean;
}) {
  const router = useRouter();
  const [ctx, setCtx] = useState(initial);
  const [open, setOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(askSetup);
  const [pending, startTransition] = useTransition();
  const active = isContextActive(ctx);

  function apply(next: GuideContext) {
    setCtx(next);
    writeContextCookie(base, next);
    startTransition(() => router.refresh());
  }

  function closeSheet(next?: GuideContext) {
    setSheetOpen(false);
    dropSetupParam();
    // Fermée sans choisir la première fois : on garde « toutes les règles »,
    // et elle ne se rouvre plus d'elle-même.
    if (next) apply(next);
    else if (neverSet) writeContextCookie(base, ctx);
  }

  if (iconOnly) {
    const label = active ? "Ma partie · " + contextSummary(ctx, options) : "Ma partie";
    return (
      <div>
        <button aria-label={label} title={label} aria-haspopup="dialog" type="button"
          className={cn("grid size-11 place-items-center rounded-full", active && "bg-[#ffda85] text-[#123d32]")}
          onClick={() => setSheetOpen(true)}><SlidersHorizontal size={19} aria-hidden /></button>
        <GuideSetupSheet open={sheetOpen} onOpenChange={o => o ? setSheetOpen(true) : closeSheet()}
          options={options} current={ctx} firstTime={neverSet} partyHint={partyHint} liveGameId={liveGameId} onApply={closeSheet} />
      </div>
    );
  }

  const toggleModule = (id: string) => {
    // Premier choix d'un module : on part de « tous sortis », puis on retire.
    const current = ctx.modules ?? options.modules.map((m) => m.id);
    const next = current.includes(id) ? current.filter((m) => m !== id) : [...current, id];
    apply({ ...ctx, modules: next });
  };
  const moduleOn = (id: string) => ctx.modules === null || ctx.modules.includes(id);

  return (
    <section
      aria-label="Ma partie"
      className={cn(
        compact ? "rounded-xl border bg-card" : "rounded-2xl border bg-card shadow-paper",
        active && "border-teal/60",
      )}
    >
      <div className={cn("flex items-center gap-2 px-3", compact ? "min-h-11" : "min-h-12")}>
        <SlidersHorizontal className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <button
          type="button"
          aria-expanded={neverSet ? undefined : open}
          aria-haspopup={neverSet ? "dialog" : undefined}
          aria-controls={neverSet ? undefined : "ma-partie-reglages"}
          onClick={() => neverSet ? setSheetOpen(true) : setOpen((o) => !o)}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-md text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="shrink-0 font-semibold">Ma partie</span>
          <span className={cn("min-w-0 py-1.5", compact ? "truncate" : "break-words", active ? "font-medium text-teal" : "text-muted-foreground")}>
            {active ? contextSummary(ctx, options) : "toutes les règles"}
          </span>
          {pending ? <Loader2 className="size-3.5 shrink-0 animate-spin text-muted-foreground" aria-hidden /> : null}
          <ChevronDown
            className={cn("ml-auto size-4 shrink-0 text-muted-foreground transition", open && "rotate-180")}
            aria-hidden
          />
        </button>
        {active ? (
          <button
            type="button"
            onClick={() => apply(NO_CONTEXT)}
            aria-label="Effacer les réglages de ma partie"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" aria-hidden />
          </button>
        ) : null}
      </div>

      <GuideSetupSheet
        open={sheetOpen}
        onOpenChange={(o) => (o ? setSheetOpen(true) : closeSheet())}
        options={options}
        current={ctx}
        firstTime={neverSet}
        partyHint={partyHint}
        liveGameId={liveGameId}
        onApply={closeSheet}
      />

      {open ? (
        <div id="ma-partie-reglages" className="flex flex-col gap-3 border-t px-3 py-3">
          <p className="text-xs text-muted-foreground">
            Les règles qui ne concernent pas ta partie restent visibles, grisées.
          </p>
          {options.joueurs.length > 1 ? (
            <Choices label="Joueurs">
              <Chip on={ctx.joueurs === null} onClick={() => apply({ ...ctx, joueurs: null })}>
                Tous
              </Chip>
              {options.joueurs.map((n) => (
                <Chip key={n} on={ctx.joueurs === n} onClick={() => apply({ ...ctx, joueurs: n })}>
                  {n}
                </Chip>
              ))}
            </Choices>
          ) : null}
          {options.modes.length > 0 ? (
            <Choices label="Mode">
              <Chip on={ctx.mode === null} onClick={() => apply({ ...ctx, mode: null })}>
                Tous
              </Chip>
              {options.modes.map((m) => (
                <Chip key={m} on={ctx.mode === m} onClick={() => apply({ ...ctx, mode: m })}>
                  {modeLabel(m)}
                </Chip>
              ))}
            </Choices>
          ) : null}
          {options.modules.length > 0 ? (
            <Choices label="Modules sortis">
              {options.modules.map((m) => (
                <Chip key={m.id} on={moduleOn(m.id)} onClick={() => toggleModule(m.id)}>
                  {m.titre}
                </Chip>
              ))}
            </Choices>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function Choices({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      <span className="w-full text-xs font-semibold tracking-wide text-muted-foreground uppercase sm:w-28">
        {label}
      </span>
      {children}
    </div>
  );
}

function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full border px-3 text-sm font-medium transition",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        on ? "border-ink bg-ink text-ink-foreground dark:border-foreground dark:bg-foreground dark:text-background" : "bg-background hover:bg-muted",
      )}
    >
      {on ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : null}
      {children}
    </button>
  );
}
