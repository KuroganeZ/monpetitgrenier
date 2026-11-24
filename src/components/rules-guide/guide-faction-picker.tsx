// « Ma faction », dans l'onglet « En partie » du guide des règles : on
// choisit sa faction une fois, ses fiches restent sous la main.
//
// Client Component : le choix est retenu dans le navigateur (localStorage,
// une clé par guide), comme convenu — rien en base, et ça marche aussi pour
// les invités. Navigation privée ou stockage bloqué : on choisit à chaque
// visite, rien ne casse.

"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronRight, RotateCcw } from "lucide-react";

export type PickerFaction = {
  id: string;
  titre: string;
  color: string;
  module: string | null;
  fiches: { id: string; titre: string; href: string }[];
};

/** Un choix fait dans un autre onglet du navigateur. */
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    // Stockage indisponible : le choix vaut pour cette visite.
  }
}

export function GuideFactionPicker({
  factions,
  storageKey,
}: {
  factions: PickerFaction[];
  /** Clé de stockage propre au guide (son adresse). */
  storageKey: string;
}) {
  // Le choix mémorisé : un état externe, lu sans casser l'hydratation
  // (côté serveur, rien n'est choisi). Dans cet onglet, l'état local prend
  // le relais dès qu'on choisit.
  const saved = useSyncExternalStore(
    subscribe,
    () => read(storageKey),
    () => null,
  );
  const [local, setLocal] = useState<string | null | undefined>(undefined);
  const picked = local !== undefined ? local : saved;

  const choose = (id: string | null) => {
    setLocal(id);
    write(storageKey, id);
  };

  const faction = factions.find((f) => f.id === picked);

  if (!faction) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">Avec quelle faction joues-tu ?</p>
        <ul className="grid grid-cols-2 gap-2">
          {factions.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => choose(f.id)}
                className="flex h-full min-h-12 w-full items-center gap-2.5 rounded-xl bg-card p-2.5 text-left text-sm font-semibold shadow-paper transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span aria-hidden className="w-2 self-stretch rounded-full" style={{ backgroundColor: f.color }} />
                {f.titre}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl bg-card shadow-paper">
      <div className="flex items-center gap-3 border-b p-3">
        <span aria-hidden className="h-10 w-2 shrink-0 rounded-full" style={{ backgroundColor: faction.color }} />
        <div className="min-w-0 flex-1">
          <p className="font-heading text-xl leading-none font-extrabold">{faction.titre}</p>
          {faction.module ? <p className="mt-0.5 text-xs text-muted-foreground">{faction.module}</p> : null}
        </div>
        <button
          type="button"
          onClick={() => choose(null)}
          className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <RotateCcw className="size-3.5" aria-hidden />
          Changer
        </button>
      </div>
      <ul className="divide-y">
        {faction.fiches.map((f) => (
          <li key={f.id}>
            <Link
              href={f.href}
              className="flex min-h-12 items-center justify-between gap-2 px-4 py-2 text-[15px] font-medium hover:bg-muted"
            >
              {f.titre}
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
