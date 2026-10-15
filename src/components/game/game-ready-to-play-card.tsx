// Carte « Prêt à jouer ? » — le raccourci vers le Mode table, ou le CTA de
// création quand aucune aide n'existe encore.
//
// Reste hors onglets : c'est le geste le plus urgent du produit, celui
// qu'on cherche assis à une table avec du bruit autour. Lui ajouter un
// clic d'onglet, c'est le dégrader exactement au pire moment.

import Link from "next/link";
import { BookOpen, Sparkles } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

type Props = {
  /** Temps d'explication en minutes, si saisi. */
  explainMinutes: number | null;
  /** Lien vers le mode table — null si le jeu n'a pas d'aide. */
  tableModeHref: string | null;
  /** Où mène « Voir l'aide » (ancre, puis onglet). */
  aidHref: string;
  /** Lien vers l'éditeur d'aide — CTA affiché quand il n'y a pas d'aide. */
  editAidHref: string | null;
};

export function GameReadyToPlayCard({
  explainMinutes,
  tableModeHref,
  aidHref,
  editAidHref,
}: Props) {
  if (tableModeHref) {
    return (
      <section className="animate-fade-up flex flex-wrap items-center gap-4 rounded-xl border border-mustard-200 bg-gradient-to-br from-mustard-50 to-mustard-100/50 p-5 [animation-delay:60ms] dark:border-mustard-900 dark:from-mustard-950 dark:to-mustard-950/40">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-mustard-600 text-white shadow-sm">
          <BookOpen className="size-5" />
        </span>
        <div className="min-w-40 flex-1">
          <p className="font-semibold">Prêt à jouer ?</p>
          <p className="text-sm text-muted-foreground">
            {explainMinutes != null
              ? `Règles expliquées en ~${explainMinutes} min. `
              : null}
            L&apos;aide de jeu complète est dans l&apos;onglet « Comment on
            joue ».
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={tableModeHref}
            className={buttonVariants({ size: "default" })}
          >
            <BookOpen />
            Mode table
          </Link>
          <Link
            href={aidHref}
            scroll={false}
            className={buttonVariants({ variant: "outline", size: "default" })}
          >
            Voir l&apos;aide
          </Link>
        </div>
      </section>
    );
  }

  if (editAidHref) {
    return (
      <Link
        href={editAidHref}
        className="animate-fade-up group flex items-center gap-4 rounded-xl border border-dashed border-mustard-300 bg-mustard-50/50 p-5 transition [animation-delay:60ms] hover:border-mustard-500 hover:bg-mustard-50 dark:border-mustard-900 dark:bg-mustard-950/30 dark:hover:bg-mustard-950/60"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-mustard-600/90 text-white shadow-sm transition group-hover:scale-105">
          <Sparkles className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Crée l&apos;aide de jeu</span>
          <span className="block text-sm text-muted-foreground">
            Pitch, tour de jeu, actions, scoring — prêt à dégainer à la table.
          </span>
        </span>
      </Link>
    );
  }

  return null;
}
