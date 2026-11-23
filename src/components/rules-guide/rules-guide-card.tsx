// Carte « Guide des règles » de l'onglet Règles (fiche propriétaire et
// fiche invité). Deux entrées sur le même guide : découvrir / consulter.
// Sans guide : lien d'import pour le propriétaire, rien pour l'invité.

import Link from "next/link";
import { BookOpenText, Compass, Search } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

type Props = {
  /** Préfixe des pages du guide ; null = pas de guide. */
  base: string | null;
  summary?: { fiches: number; draft: boolean; partial: boolean } | null;
  /** Propriétaire : lien d'import quand il n'y a pas de guide. */
  importHref?: string;
};

export function RulesGuideCard({ base, summary, importHref }: Props) {
  if (!base) {
    return importHref ? (
      <Link
        href={importHref}
        className="flex min-h-11 items-center gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground"
      >
        <BookOpenText className="size-4 shrink-0" aria-hidden />
        Importer un guide des règles (fiches à deux niveaux, recherche, lexique)
      </Link>
    ) : null;
  }

  return (
    <section
      aria-labelledby="guide-regles-titre"
      className="flex flex-col gap-3 rounded-xl bg-card p-5 shadow-xs"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-mustard-100 text-mustard-800 dark:bg-mustard-900/50 dark:text-mustard-200">
          <BookOpenText className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="guide-regles-titre" className="font-semibold">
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
      <div className="flex flex-wrap gap-2">
        <Link href={`${base}#decouvrir`} className={buttonVariants({ variant: "outline" })}>
          <Compass aria-hidden />
          Découvrir le jeu
        </Link>
        <Link href={`${base}#consulter`} className={buttonVariants()}>
          <Search aria-hidden />
          Consulter une règle
        </Link>
      </div>
    </section>
  );
}
