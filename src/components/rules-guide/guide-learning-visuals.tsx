"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, ChevronDown, ImageOff, X, ZoomIn } from "lucide-react";
import { Mascot } from "@/components/shared/mascot";
import type { MascotState } from "@/lib/mascot";
import { learningAssetHref } from "@/lib/rules-guide/learning";
import type { LearningSource, LearningVisual } from "@/lib/validation/guide-learning";
import { cn } from "@/lib/utils";

/** Référence immédiatement lisible, détails sans gros bouton. La
 * provenance du visuel et les sources de la consigne restent distinctes. */
export function LearningSources({ refs }: { refs: LearningSource[] }) {
  return (
    <details className="group min-w-0 text-xs text-muted-foreground">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md py-2 leading-snug focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <BookOpen className="size-3.5 shrink-0" aria-hidden />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {refs.map((ref, i) => <span key={i}>{i > 0 ? " · " : ""}{ref.titre.split(" · ")[0]} · {ref.reference}</span>)}
        </span>
        <ChevronDown className="ml-auto size-3.5 shrink-0 group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="space-y-2 border-l-2 border-border pb-2 pl-3">
        {refs.map((ref, i) => (
          <li key={i} className="min-w-0 [overflow-wrap:anywhere]">
            <p className="font-medium text-foreground">{ref.titre} · {ref.reference}</p>
            {ref.edition ? <p>{ref.edition}</p> : null}
            {ref.url ? <a href={ref.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ring">Consulter la source <span className="sr-only">(nouvel onglet)</span></a> : null}
          </li>
        ))}
      </ul>
    </details>
  );
}

export function LearningDialog({ open, onClose, title, children, wide = false }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (open && dialog && !dialog.open) dialog.showModal();
    else if (!open && dialog?.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      className={cn("fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%-1rem)] min-w-0 overflow-y-auto rounded-xl border bg-card p-0 text-foreground shadow-xl backdrop:bg-black/55", wide ? "max-w-[880px]" : "max-w-lg")}
    >
      <div className="min-w-0">
        <header className="sticky top-0 z-10 grid grid-cols-[minmax(0,1fr)_44px] items-center gap-2 border-b bg-card px-3 py-2 sm:px-5">
          <h2 className="font-heading text-lg font-bold [overflow-wrap:anywhere]">{title}</h2>
          <button type="button" className="grid size-11 place-items-center rounded-lg border hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring" aria-label="Fermer" onClick={onClose}><X aria-hidden className="size-5" /></button>
        </header>
        <div className="min-w-0 p-3 sm:p-5">{open ? children : null}</div>
      </div>
    </dialog>
  );
}

function VisualImage({ base, version, visual, thumbnail }: { base: string; version: string; visual: LearningVisual; thumbnail?: boolean }) {
  const src = learningAssetHref(base, version, visual.assetId);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (failedSrc === src) return (
    <span className="flex min-h-12 flex-col items-center justify-center gap-1 p-1 text-center text-xs text-muted-foreground">
      <ImageOff className="size-5" aria-hidden /> Visuel indisponible
    </span>
  );
  return (
    // eslint-disable-next-line @next/next/no-img-element -- image privée, aucune optimisation publique ni téléchargement tiers
    <img src={src} alt={visual.alt} width={visual.largeur} height={visual.hauteur}
      loading={thumbnail ? "lazy" : undefined} onError={() => setFailedSrc(src)}
      className={thumbnail ? "block size-full min-h-0 min-w-0 object-contain" : "mx-auto block h-auto w-auto max-h-[65dvh] max-w-full object-contain"}
    />
  );
}

export type GalleryContent = { title: string; visuals: LearningVisual[] };

export function MaterialVisual({ title, visuals, base, version, onGallery, large = false }: {
  title: string; visuals?: LearningVisual[]; base: string; version: string;
  onGallery: (value: GalleryContent) => void; large?: boolean;
}) {
  const first = visuals?.[0];
  const size = large ? "h-40 sm:h-52 w-full" : "h-[62px] w-full min-[360px]:h-[70px] md:h-[88px]";
  if (!first) return (
    <div className={cn("grid min-w-0 place-items-center rounded-lg border border-dashed bg-background p-1 text-center text-[10px] text-muted-foreground", size)} aria-label="Aucun visuel fourni">
      <div><ImageOff className="mx-auto mb-1 size-4" aria-hidden /> Sans visuel</div>
    </div>
  );
  return (
    <button type="button" aria-label={`Agrandir : ${title}`} aria-description={first.legende} onClick={() => onGallery({ title, visuals })}
      className={cn("relative flex min-w-0 items-center justify-center overflow-hidden rounded-lg border bg-paper p-1 focus-visible:outline-2 focus-visible:outline-ring", size)}
    >
      <VisualImage base={base} version={version} visual={first} thumbnail />
      <span className="absolute right-0.5 bottom-0.5 rounded bg-card p-0.5 text-foreground shadow-sm" aria-hidden><ZoomIn className="size-3.5" /></span>
    </button>
  );
}

export function LearningGallery({ gallery, base, version, onClose }: {
  gallery: GalleryContent | null; base: string; version: string; onClose: () => void;
}) {
  return (
    <LearningDialog open={gallery !== null} onClose={onClose} title={gallery?.title ?? "Visuels"} wide>
      {gallery?.visuals.map((visual, i) => (
        <figure key={`${visual.assetId}-${i}`} className="mb-4 min-w-0 rounded-lg border bg-card p-2 last:mb-0 sm:p-3">
          <div className="grid min-w-0 place-items-center overflow-hidden rounded-lg bg-paper p-1">
            <VisualImage base={base} version={version} visual={visual} />
          </div>
          <figcaption className="mt-2 min-w-0 text-sm leading-relaxed [overflow-wrap:anywhere]">
            <p className="text-xs font-semibold text-muted-foreground">{visual.type === "officiel" ? "Extrait / illustration officielle" : "Schéma indicatif"} · {visual.largeur} × {visual.hauteur} px natifs</p>
            <p>{visual.legende}</p>
            <LearningSources refs={[visual.source]} />
          </figcaption>
        </figure>
      ))}
    </LearningDialog>
  );
}

export function LearningMascot({ state = "expliquer", size = 64, animate = false, children }: { state?: MascotState; size?: number; animate?: boolean; children: ReactNode }) {
  return <div className="flex min-w-0 items-start gap-3"><Mascot state={state} size={size} plate animate={animate} className="self-start" /><div className="min-w-0 flex-1">{children}</div></div>;
}
