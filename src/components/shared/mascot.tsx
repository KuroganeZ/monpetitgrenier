// Griotte, la mascotte, dans l'une de ses humeurs (cf. lib/mascot.ts).
//
// Une image fixe, à fond transparent. Son trait est noir : sur le bleu
// nuit du thème sombre, ses accessoires dessinés au trait (« zzz », point
// d'interrogation, traits de vitesse) se perdraient. `plate` la pose sur
// une pastille de papier, claire dans les deux thèmes — à utiliser quand
// elle est seule sur le fond de la page. Dans une carte ou une bulle de
// papier, elle n'en a pas besoin.
//
// Server Component : une image, aucun JavaScript.

import Image from "next/image";
import { mascotAlt, mascotImage, type MascotMood } from "@/lib/mascot";
import { cn } from "@/lib/utils";

type Props = {
  mood: MascotMood;
  /** Taille en pixels. 96 par défaut. */
  size?: number;
  /** Posée sur une pastille de papier (lisible aussi en thème sombre). */
  plate?: boolean;
  /**
   * Décorative par défaut : le texte à côté dit déjà ce qui se passe.
   * Passe `false` quand elle porte seule l'information.
   */
  decorative?: boolean;
  className?: string;
  /** Classes de l'image seule (une animation, quand elle est sur pastille). */
  imageClassName?: string;
};

export function Mascot({
  mood,
  size = 96,
  plate = false,
  decorative = true,
  className,
  imageClassName,
}: Props) {
  const image = (
    <Image
      src={mascotImage(mood)}
      width={size}
      height={size}
      // 320 px et une vingtaine de Ko : l'optimiseur n'a rien à gagner.
      unoptimized
      // Grande, elle est en tête d'écran (accueil d'un chapitre, fête de
      // fin) et souvent le plus gros élément affiché : on la charge tout
      // de suite plutôt qu'à l'approche (avertissement LCP de Next).
      loading={size >= 120 ? "eager" : undefined}
      alt={decorative ? "" : mascotAlt(mood)}
      aria-hidden={decorative ? true : undefined}
      draggable={false}
      className={cn(
        "shrink-0 select-none [-webkit-touch-callout:none]",
        !plate && className,
        imageClassName,
      )}
      style={{ width: size, height: size }}
    />
  );
  if (!plate) return image;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border border-paper-edge bg-paper shadow-[0_3px_0_var(--paper-shadow)]",
        className,
      )}
      style={{ width: size * 1.3, height: size * 1.3 }}
    >
      {image}
    </span>
  );
}
