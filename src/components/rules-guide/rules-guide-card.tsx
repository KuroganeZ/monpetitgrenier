// Carte « Guide des règles » de l'onglet Règles (fiche propriétaire et
// fiche invité), mise en avant : c'est le contenu principal de l'onglet.
// Deux entrées sur le même guide : découvrir / consulter.
// Sans guide : bouton d'import pour le propriétaire, rien pour l'invité.
// Guide qui dépend de la partie (joueurs, mode, modules) : un lien
// « Régler ma partie » ouvre la feuille « Ta partie » sur le sommaire.

import Link from "next/link";
import { BookOpenText, Compass, FileJson, Search, SlidersHorizontal } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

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
};

const HIGHLIGHT =
  "rounded-2xl border-2 border-mustard-300 bg-gradient-to-br from-mustard-50 via-mustard-100/70 to-mustard-200/40 p-5 shadow-[0_3px_0_var(--paper-shadow)] dark:border-mustard-300/40 dark:from-mustard-300/15 dark:via-mustard-300/10 dark:to-transparent";

export function RulesGuideCard({
  base,
  summary,
  importHref,
  partySetup = false,
  partySummary = null,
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
    <section aria-labelledby="guide-regles-titre" className={`${HIGHLIGHT} flex flex-col gap-4`}>
      <div className="flex items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-mustard-600 text-white shadow-sm">
          <BookOpenText className="size-6" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="guide-regles-titre" className="font-heading text-lg font-semibold">
            Guide des règles
          </h2>
          <p className="text-sm text-muted-foreground">
            {summary ? `${summary.fiches} fiches` : "Fiches thématiques"}
            {summary?.draft ? " · brouillon" : null}
            {summary?.partial ? " · partiel" : null}
            {" — l'essentiel d'abord, le détail sur demande."}
          </p>
        </div>
      </div>
      {partySetup ? (
        <Link
          href={`${base}?regler=1`}
          className="flex min-h-11 items-center gap-2 rounded-xl border border-dashed border-mustard-500 bg-card px-3 text-sm transition hover:border-solid dark:border-mustard-300/50"
        >
          <SlidersHorizontal className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1 truncate">
            <span className="font-semibold">Ma partie</span>
            {partySummary ? <span className="text-teal"> · {partySummary}</span> : null}
          </span>
          <span className="font-semibold text-primary">Régler</span>
        </Link>
      ) : null}
      <div className="grid gap-2 sm:grid-cols-2">
        <Link href={`${base}/decouvrir`} className={`${buttonVariants({ variant: "outline", size: "lg" })} w-full bg-card`}>
          <Compass aria-hidden />
          Apprendre le jeu
        </Link>
        <Link href={base} className={`${buttonVariants({ size: "lg" })} w-full`}>
          <Search aria-hidden />
          Consulter une règle
        </Link>
      </div>
    </section>
  );
}
