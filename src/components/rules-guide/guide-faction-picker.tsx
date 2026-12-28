// La faction choisie est un raccourci de consultation, pas un réglage des
// règles. Une clé de navigateur par adresse du guide (propriétaire/invité).
"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, ChevronDown, ChevronRight, EyeOff, Flag, Pencil } from "lucide-react";

type FactionFiche = { id: string; titre: string; href: string; outside: string | null };
export type PickerFaction = {
  id: string;
  titre: string;
  color: string;
  module: string | null;
  fit: { total: number; fit: number; reason: string | null } | null;
  fiches: FactionFiche[];
};

const SAME_TAB_CHANGE = "mpg-guide-faction-change";
const QUICK_COUNT = 4;

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(SAME_TAB_CHANGE, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SAME_TAB_CHANGE, onChange);
  };
}

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): boolean {
  try {
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
    window.dispatchEvent(new Event(SAME_TAB_CHANGE));
    return true;
  } catch {
    // Stockage indisponible : la sélection reste utilisable pendant la visite.
    return false;
  }
}

function ficheCount(n: number) {
  return `${n} fiche${n === 1 ? "" : "s"}`;
}

/** Même vocabulaire que le reste du guide, mais en ligne dans une petite carte. */
function FactionContextNotice({ reason }: { reason: string | null }) {
  return (
    <span className="mt-1 flex min-w-0 items-start gap-1 text-xs font-medium text-muted-foreground">
      <EyeOff className="mt-0.5 size-3 shrink-0" aria-hidden />
      <span className="min-w-0 wrap-anywhere">Hors partie{reason ? ` · ${reason}` : ""}</span>
    </span>
  );
}

function FactionFiches({ fiches }: { fiches: FactionFiche[] }) {
  return (
    <ul className="grid min-w-0 gap-2 min-[360px]:grid-cols-2 lg:grid-cols-4">
      {fiches.map((f) => (
        <li key={f.id} className="min-w-0">
          <Link href={f.href} className="flex h-full min-h-12 items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="min-w-0 flex-1 wrap-anywhere">
              {f.titre}
              {f.outside ? <FactionContextNotice reason={f.outside} /> : null}
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function GuideFactionPicker({ factions, storageKey }: { factions: PickerFaction[]; storageKey: string }) {
  // Côté serveur, pas de choix ; useSyncExternalStore relit le navigateur
  // après hydratation sans mismatch. Un choix dans un autre onglet est repris.
  const saved = useSyncExternalStore(subscribe, () => read(storageKey), () => null);
  const [fallback, setFallback] = useState<string | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const picked = fallback !== undefined ? fallback : saved;
  const faction = factions.find((f) => f.id === picked);
  const choosing = !faction || editing;
  const modifyRef = useRef<HTMLButtonElement>(null);
  const choiceRefs = useRef(new Map<string, HTMLButtonElement>());
  const nextFocus = useRef<"choices" | "modify" | null>(null);

  // Quand un contrôle disparaît après son activation au clavier, le focus
  // rejoint le contrôle suivant (pas le début de la page). À l'hydratation et
  // lors d'un changement externe, ne jamais voler le focus au lecteur.
  useEffect(() => {
    if (nextFocus.current === "choices" && choosing) {
      (choiceRefs.current.get(faction?.id ?? "") ?? choiceRefs.current.get(factions[0]?.id ?? ""))?.focus();
      nextFocus.current = null;
    } else if (nextFocus.current === "modify" && !choosing) {
      modifyRef.current?.focus();
      nextFocus.current = null;
    }
  }, [choosing, faction, factions]);

  function choose(id: string | null) {
    if (id !== null && !factions.some((f) => f.id === id)) return;
    nextFocus.current = id ? "modify" : "choices";
    setFallback(write(storageKey, id) ? undefined : id);
    setEditing(false);
  }

  // Prioriser les fiches applicables sans masquer les autres : la fiche
  // hors partie demeure consultable et son badge indique pourquoi.
  const ordered = faction ? [...faction.fiches.filter((f) => !f.outside), ...faction.fiches.filter((f) => f.outside)] : [];
  const count = faction ? ficheCount(faction.fiches.length) : "";

  if (!factions.length) return null;

  return (
    <section aria-label="Ma faction" data-faction-panel data-faction-mode={choosing ? "choose" : "active"} className="min-w-0 rounded-xl border border-t-4 border-t-primary bg-card p-3 shadow-paper sm:p-4">
      <h2 className="flex items-center gap-2 font-heading text-lg font-bold">
        <Flag className="size-5 shrink-0 text-primary" aria-hidden /> Ma faction
      </h2>
      {choosing ? (
        <>
          <p className="mt-1 text-sm text-muted-foreground">Choisis la faction que tu joues pour retrouver ses fiches à portée de main.</p>
          <ul className="mt-3 grid min-w-0 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
            {factions.map((f, index) => (
              <li key={f.id} className={`min-w-0${factions.length % 2 === 1 && index === factions.length - 1 ? " min-[360px]:col-span-2 sm:col-span-1" : ""}`}>
                <button
                  ref={(node) => { if (node) choiceRefs.current.set(f.id, node); else choiceRefs.current.delete(f.id); }}
                  type="button"
                  aria-pressed={f.id === faction?.id}
                  onClick={() => choose(f.id)}
                  className="flex h-full min-h-14 w-full min-w-0 items-center gap-2 rounded-lg border bg-background p-2.5 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary"
                >
                  <span aria-hidden className="w-1.5 shrink-0 self-stretch rounded-full" style={{ backgroundColor: f.color }} />
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    <span className="block font-semibold">{f.titre}</span>
                    <span className="block text-xs text-muted-foreground">{ficheCount(f.fiches.length)}{f.module && (!f.fit || f.fit.fit > 0) ? ` · ${f.module}` : ""}</span>
                    {f.fit && f.fit.fit === 0 ? <FactionContextNotice reason={f.fit.reason} /> : null}
                  </span>
                  {f.id === faction?.id ? <Check className="size-4 shrink-0 text-primary" aria-hidden /> : <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
          {editing && faction ? (
            <div className="mt-2 flex flex-wrap items-center justify-end gap-x-3">
              <button type="button" className="min-h-11 rounded-md px-2 text-sm text-muted-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring" onClick={() => choose(null)}>Effacer mon choix</button>
              <button type="button" className="min-h-11 rounded-md px-2 text-sm font-semibold text-primary hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring" onClick={() => { nextFocus.current = "modify"; setEditing(false); }}>Annuler</button>
            </div>
          ) : null}
        </>
      ) : (
        <>
          <div className="mt-2 flex min-w-0 flex-wrap items-center gap-2">
            <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ backgroundColor: faction.color }} />
            <div className="min-w-0 flex-1">
              <p className="font-heading text-lg leading-tight font-bold wrap-anywhere" data-active-faction>{faction.titre}</p>
              <p className="text-xs text-muted-foreground">{count}{faction.module ? ` · ${faction.module}` : ""}{faction.fit && faction.fit.fit < faction.fit.total && faction.fit.fit > 0 ? ` · ${faction.fit.fit} pour cette partie` : ""}</p>
              {faction.fit && faction.fit.fit === 0 ? <FactionContextNotice reason={faction.fit.reason} /> : null}
            </div>
            <button
              type="button"
              ref={modifyRef}
              aria-label="Modifier ma faction"
              onClick={() => { nextFocus.current = "choices"; setEditing(true); }}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold text-primary hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Pencil className="size-4" aria-hidden /> Modifier
            </button>
          </div>
          <div className="mt-3">
            <FactionFiches fiches={ordered.slice(0, QUICK_COUNT)} />
            {ordered.length > QUICK_COUNT ? (
              <details className="group mt-2">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md text-sm font-semibold text-primary focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                  {ordered.length - QUICK_COUNT === 1 ? "Voir l’autre fiche" : `Voir les ${ordered.length - QUICK_COUNT} autres fiches`} <ChevronDown className="size-4 group-open:rotate-180" aria-hidden />
                </summary>
                <FactionFiches fiches={ordered.slice(QUICK_COUNT)} />
              </details>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
