// Carte « Guide des règles » de l'onglet Règles (fiche propriétaire et
// fiche invité), mise en avant : c'est le contenu principal de l'onglet.
// Deux entrées sur le même guide : découvrir / consulter.
// Sans guide : bouton d'import pour le propriétaire, rien pour l'invité.
// Guide qui dépend de la partie (joueurs, mode, modules) : un lien
// « Régler ma partie » ouvre la feuille « Ta partie » sur le sommaire.

import Link from "next/link";
import { BookOpenText, Boxes, Compass, Dices, FileJson, Search, SlidersHorizontal } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  /** Préfixe des pages du guide ; null = pas de guide. */
  base: string | null;
  summary?: { fiches: number; draft: boolean; partial: boolean } | null;
  /** Propriétaire : lien d'import quand il n'y a pas de guide. */
  importHref?: string;
  /** Le guide dépend de la partie : afficher « Régler ma partie ». */
  partySetup?: boolean;
  /** La partie réglée, en clair (« 2 joueurs · Compétitif »), ou null. */
  partySummary?: string | null;
  setupHref?: string | null;
  /** Le vrai parcours illustré existe et utilise /decouvrir. */
  learningHref?: string;
  consultationHref?:string;
  unifiedHref?:string;
  /** Carte intégrée au ticket propriétaire (sans second cadre ni pictogramme). */
  embedded?: boolean;
  /** Lien vers les autres sources depuis le ticket de la fiche. */
  rulesHref?: string | null;
};

const HIGHLIGHT =
  "rounded-2xl border border-mustard-300 bg-mustard-50 p-3 shadow-[0_3px_0_var(--paper-shadow)] sm:p-4 dark:border-mustard-300/40 dark:bg-mustard-300/10";

export function RulesGuideCard({
  base,
  summary,
  importHref,
  partySetup = false,
  partySummary = null,
  setupHref = null,
  learningHref,
  consultationHref,
  unifiedHref,
  embedded = false,
  rulesHref = null,
}: Props) {
  if (!base) {
    return importHref ? (
      <section aria-labelledby="guide-import-titre" className={`${HIGHLIGHT} flex flex-col gap-3`}>
        <div className="flex items-start gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-mustard-600 text-white shadow-sm">
            <BookOpenText className="size-6" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id="guide-import-titre" className="font-heading text-lg font-semibold">
              Guide des règles
            </h2>
            <p className="text-sm text-muted-foreground">
              Pas encore de guide pour ce jeu. Importe-le pour avoir l&apos;essentiel,
              le détail et la recherche sous la main.
            </p>
          </div>
        </div>
        <Link href={importHref} className={`${buttonVariants({ size: "lg" })} w-full sm:w-fit`}>
          <FileJson aria-hidden />
          Importer le guide (JSON)
        </Link>
      </section>
    ) : null;
  }

  return (
    <section aria-labelledby="guide-regles-titre" className={cn("flex min-w-0 flex-col gap-2", !embedded && HIGHLIGHT)}>
      <div className="flex items-start gap-3">
        {!embedded && <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-mustard-600 text-white shadow-sm">
          <BookOpenText className="size-5" aria-hidden />
        </span>}
        <div className="min-w-0">
          <h2 id="guide-regles-titre" className={cn("font-heading font-semibold", embedded ? "sr-only" : "text-lg")}>
            Guide des règles
          </h2>
          <p className="text-sm text-muted-foreground">
            {embedded ? "Guide Griotte disponible · " : null}{summary ? `${summary.fiches} fiches` : "Fiches thématiques"}
            {summary?.draft ? " · brouillon" : null}
            {summary?.partial ? " · partiel" : null}
          </p>
        </div>
      </div>
      <div className={cn("grid gap-2 min-[380px]:grid-cols-2", embedded && "grid-cols-2 [&>a]:px-2 [&>a]:text-xs [&>a]:sm:text-sm")}>
        <Link prefetch={base.startsWith("/l/")?false:undefined} href={learningHref ?? base} className={cn(buttonVariants({ size: "lg" }), "h-auto min-h-11 min-w-0 w-full whitespace-normal text-center leading-tight")}>
          <Compass aria-hidden />
          {learningHref ? "Apprendre avec Griotte" : "Apprendre"}
        </Link>
        <Link prefetch={base.startsWith("/l/")?false:undefined} href={consultationHref ?? `${base}/partie`} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-auto min-h-11 min-w-0 w-full whitespace-normal bg-card text-center leading-tight")}>
          <Search aria-hidden />
          Trouver une règle
        </Link>
      </div>
      <div className="flex flex-wrap items-center gap-x-4">
      {unifiedHref&&<Link href={unifiedHref} prefetch={false} className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary">Ouvrir Griotte</Link>}
      <Link prefetch={base.startsWith("/l/")?false:undefined} href={learningHref ? base : `${base}/decouvrir`} className="inline-flex min-h-11 w-fit items-center gap-2 rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {learningHref ? <BookOpenText className="size-4" aria-hidden /> : <Dices className="size-4" aria-hidden />}
        {learningHref ? "Sommaire du guide" : "Parcours complet"}
      </Link>
      {setupHref ? (
        <Link prefetch={base.startsWith("/l/")?false:undefined} href={setupHref} className="inline-flex min-h-11 w-fit items-center gap-2 rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Boxes className="size-4" aria-hidden />
          Mise en place
        </Link>
      ) : null}
      {rulesHref && (
        <Link prefetch={base.startsWith("/l/")?false:undefined} href={rulesHref} className="inline-flex min-h-11 w-fit items-center gap-2 rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <BookOpenText className="size-4" aria-hidden />
          Toutes les règles
        </Link>
      )}
      </div>
      {partySetup ? (
        <Link
          prefetch={base.startsWith("/l/")?false:undefined} href={`${base}?regler=1`}
          className="flex min-h-11 items-center gap-2 rounded-xl border border-dashed border-mustard-500 bg-card px-3 text-sm transition hover:border-solid dark:border-mustard-300/50"
        >
          <SlidersHorizontal className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1 break-words py-1.5">
            <span className="font-semibold">Ma partie</span>
            {partySummary ? <span className="text-teal"> · {partySummary}</span> : null}
          </span>
          <span className="font-semibold text-primary">Régler</span>
        </Link>
      ) : null}
    </section>
  );
}
