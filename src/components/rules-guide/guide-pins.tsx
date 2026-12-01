// « Mes fiches de table » : les fiches épinglées d'un guide, pour les
// retrouver en un toucher dans l'onglet « En partie ».
//
// Gardées dans le navigateur (localStorage), une liste par guide : la clé
// est l'adresse du guide, donc propre au jeu et à l'accès (propriétaire,
// invité). Rien ne part au serveur : chacun épingle ce qui l'aide, lui.
//
// Stockage indisponible (navigation privée stricte, quota) : le bouton
// reste utilisable le temps de la page, sans rien retenir, et on le dit.

"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronRight, Pin, PinOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { animate } from "motion/react";
import { AnimatedList } from "@/components/motion/animated-list";

/** Une liste par guide. */
export function pinsKey(base: string): string {
  return `mpg-guide-epingles:${base}`;
}

/** Au-delà, on retire la plus ancienne : la liste reste lisible d'un coup d'œil. */
const MAX_PINS = 12;
/** Prévient les composants de la page qu'une épingle a changé. */
const EVENT = "mpg-guide-epingles";

/**
 * Repli en mémoire quand le navigateur refuse le stockage : les épingles
 * tiennent le temps de la page, sans être retenues.
 */
const memory = new Map<string, string>();
const unavailable = new Set<string>();

function readRaw(key: string): string {
  if (unavailable.has(key)) return memory.get(key) ?? "[]";
  try {
    return window.localStorage.getItem(key) ?? "[]";
  } catch {
    unavailable.add(key);
    return memory.get(key) ?? "[]";
  }
}

function writeRaw(key: string, raw: string) {
  memory.set(key, raw);
  try {
    window.localStorage.setItem(key, raw);
  } catch {
    unavailable.add(key);
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  // Une autre fenêtre du même guide (ou onglet) a changé les épingles.
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function parsePins(raw: string | null): string[] | null {
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Les épingles d'un guide, tenues à jour entre composants de la page. */
function usePins(key: string) {
  // null côté serveur et au premier rendu : rien d'épinglé n'est supposé.
  const raw = useSyncExternalStore(subscribe, () => readRaw(key), () => null);
  const pins = useMemo(() => parsePins(raw), [raw]);
  const available = raw === null || !unavailable.has(key);

  const toggle = (id: string) => {
    const current = parsePins(readRaw(key)) ?? [];
    const next = current.includes(id)
      ? current.filter((p) => p !== id)
      : [...current, id].slice(-MAX_PINS);
    writeRaw(key, JSON.stringify(next));
  };

  return { pins, available, toggle };
}

/**
 * L'épingle s'envole jusqu'à « En partie » (le lien marqué
 * data-pin-target dans la navigation du guide), qui sursaute en la
 * recevant : on voit où la fiche est rangée. Rien si le lien n'est pas à
 * l'écran ou si on a demandé moins d'animations.
 */
function flyToTable(from: HTMLElement) {
  const target = document.querySelector<HTMLElement>("[data-pin-target]");
  const icon = from.querySelector("svg");
  if (!target || !icon || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const a = icon.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  if (b.bottom < 0 || b.top > window.innerHeight) return;

  const flyer = document.createElement("span");
  flyer.setAttribute("aria-hidden", "true");
  flyer.className =
    "pointer-events-none fixed z-50 flex size-9 items-center justify-center rounded-full bg-mustard-300 text-ink shadow-paper";
  flyer.style.left = `${a.left + a.width / 2 - 18}px`;
  flyer.style.top = `${a.top + a.height / 2 - 18}px`;
  flyer.appendChild(icon.cloneNode(true));
  document.body.appendChild(flyer);

  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  void animate(
    flyer,
    { x: [0, dx * 0.5, dx], y: [0, Math.min(dy, 0) - 70, dy], scale: [1, 1.25, 0.5], opacity: [1, 1, 0.2] },
    { duration: 0.7, ease: "easeInOut" },
  ).then(() => {
    flyer.remove();
    void animate(target, { scale: [1, 1.15, 1] }, { duration: 0.35 });
  });
}

/** Le bouton d'épinglage, sur une fiche. */
export function GuidePinButton({ base, ficheId }: { base: string; ficheId: string }) {
  const { pins, available, toggle } = usePins(pinsKey(base));
  const pinned = pins?.includes(ficheId) ?? false;
  const label = pinned ? "Retirer de mes fiches de table" : "Épingler dans mes fiches de table";

  return (
    <button
      type="button"
      aria-pressed={pinned}
      onClick={(e) => {
        if (!pinned) flyToTable(e.currentTarget);
        toggle(ficheId);
      }}
      title={available ? label : "Ce navigateur ne garde pas les épingles : elles seront perdues en quittant la page."}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        pinned
          ? "border-mustard-500 bg-mustard-100 text-mustard-950 dark:bg-mustard-900/50 dark:text-mustard-100"
          : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {pinned ? <PinOff className="size-4" aria-hidden /> : <Pin className="size-4" aria-hidden />}
      {pinned ? "Épinglée" : "Épingler"}
      <span className="sr-only"> — {label}</span>
    </button>
  );
}

/** « Mes fiches de table », dans l'onglet « En partie ». */
export function GuidePins({
  base,
  fiches,
}: {
  base: string;
  /** Titre et adresse de chaque fiche du guide, par id. */
  fiches: Record<string, { titre: string; href: string }>;
}) {
  const { pins, available } = usePins(pinsKey(base));
  // Une fiche épinglée puis retirée du guide (réimport) : oubliée.
  const shown = (pins ?? []).filter((id) => fiches[id]);

  return (
    <section aria-labelledby="h-epingles" className="flex flex-col gap-3">
      <h2 id="h-epingles" className="flex items-center gap-2 font-heading text-lg font-bold text-muted-foreground">
        <Pin className="size-4" aria-hidden />
        Mes fiches de table
      </h2>
      {pins === null ? null : shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-3 text-sm text-muted-foreground">
          Épingle les fiches que tu consultes souvent (bouton « Épingler » en haut d&apos;une fiche) :
          elles t&apos;attendront ici, à un toucher.
          {available ? null : " Ce navigateur ne les garde pas d'une visite à l'autre."}
        </p>
      ) : (
        <AnimatedList as="ul" className="grid gap-2 sm:grid-cols-2">
          {shown.map((id) => (
              <Link
                key={id}
                href={fiches[id].href}
                className="flex min-h-13 items-center justify-between gap-2 rounded-2xl border-2 border-mustard-300 bg-card px-4 py-3 font-semibold shadow-paper transition hover:bg-muted dark:border-mustard-800"
              >
                {fiches[id].titre}
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
          ))}
        </AnimatedList>
      )}
    </section>
  );
}
