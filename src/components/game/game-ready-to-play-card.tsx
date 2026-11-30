// Carte « Prêt à jouer ? » — le raccourci vers la mise en place.
//
// Reste hors onglets : c'est le geste le plus urgent du produit, celui
// qu'on cherche assis à une table avec du bruit autour. Lui ajouter un
// clic d'onglet, c'est le dégrader exactement au pire moment.
//
// Deux destinations, selon ce que le jeu a :
//   - la fiche « Mise en place » du guide des règles (bouton principal) ;
//   - la vidéo de règles, ouverte dans YouTube (principal s'il n'y a pas
//     de guide, secondaire sinon).
// Sans l'un ni l'autre, la page hôte n'affiche pas la carte.

import Link from "next/link";
import { BookOpen, Boxes, Play } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

type Props = {
  /** Temps d'explication en minutes, si saisi. */
  explainMinutes: number | null;
  /** Fiche « mise en place » du guide des règles, ou null. */
  setupHref: string | null;
  /** Première vidéo de règles (YouTube), ou null. */
  videoUrl: string | null;
  /** L'onglet « Règles » : livrets, guide complet, vidéos. null : on y est déjà. */
  rulesHref: string | null;
};

export function GameReadyToPlayCard({
  explainMinutes,
  setupHref,
  videoUrl,
  rulesHref,
}: Props) {
  if (!setupHref && !videoUrl) return null;

  return (
    <section className="animate-arrive flex flex-wrap items-center gap-4 rounded-xl border border-mustard-200 bg-gradient-to-br from-mustard-50 to-mustard-100/50 p-5 [animation-delay:440ms] dark:border-mustard-300/40 dark:from-card dark:to-card">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-mustard-600 text-white shadow-sm">
        <BookOpen className="size-5" aria-hidden />
      </span>
      <div className="min-w-40 flex-1">
        <p className="font-semibold">Prêt à jouer ?</p>
        <p className="text-sm text-muted-foreground">
          {explainMinutes != null ? `Règles expliquées en ~${explainMinutes} min. ` : null}
          {setupHref ? "Sors la boîte, on commence par la mise en place." : "La vidéo explique tout en quelques minutes."}{" "}
          {rulesHref ? (
            <Link href={rulesHref} scroll={false} className="underline underline-offset-2 hover:text-foreground">
              Toutes les règles
            </Link>
          ) : null}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {setupHref ? (
          <Link href={setupHref} className={buttonVariants()}>
            <Boxes aria-hidden />
            Mise en place
          </Link>
        ) : null}
        {videoUrl ? (
          <a
            href={videoUrl}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: setupHref ? "outline" : "default" })}
          >
            <Play aria-hidden />
            {setupHref ? "Vidéo" : "Voir la vidéo"}
          </a>
        ) : null}
      </div>
    </section>
  );
}
