// Griotte Club 57 : une image décorative, l'information reste dans le texte.
// Pas de cycle au toucher ni d'animation permanente. Les transitions,
// facultatives, ne jouent qu'à l'apparition ou au changement de sprite.
import Image from "next/image";
import { mascotPresentation, type MascotState } from "@/lib/mascot";
import { cn } from "@/lib/utils";

type Props = {
  state: MascotState;
  /** Taille totale en pixels ; un visage seul en dessous de 64 px. */
  size?: number;
  /** Pastille claire aussi en thème clair, utile sur les surfaces colorées. */
  plate?: boolean;
  decorative?: boolean;
  className?: string;
  /** Une seule brève animation au changement d'état (pas de boucle). */
  animate?: boolean;
};

export function Mascot({ state, size = 96, plate = false, decorative = true, className, animate = false }: Props) {
  const { sprite, src, alt } = mascotPresentation(state, size);
  return (
    <Image
      key={sprite}
      src={src}
      width={size}
      height={size}
      unoptimized
      loading={size >= 120 ? "eager" : undefined}
      alt={decorative ? "" : alt}
      aria-hidden={decorative ? true : undefined}
      draggable={false}
      data-mascot-state={state}
      data-mascot-sprite={sprite}
      className={cn(
        // Une pastille en fond, pas une découpe circulaire : les chaussures,
        // le livre et les étoiles dépassent parfois du disque.
        "griotte-sprite shrink-0 select-none object-contain [-webkit-touch-callout:none] dark:[--griotte-plate:#f4ead6] dark:p-[3px]",
        plate && "[--griotte-plate:#fff7e2] p-[3px]",
        animate && sprite !== "icone" && (state === "reussir" ? "griotte-celebrate" : "griotte-transition"),
        className,
      )}
      style={{ width: size, height: size }}
    />
  );
}
