// Des éclats de couleur qui jaillissent d'un point puis retombent : les
// confettis d'une bonne nouvelle (« Oui, je viens ! », le jeu de la
// soirée dévoilé). Décoratif, sans JavaScript : la classe mpg-burst
// (globals.css) fait tout, et disparaît si l'appareil demande moins
// d'animations.
//
// À poser dans un parent `relative` ; les éclats partent de son centre
// (ou de `top`, en hauteur).

import { cn } from "@/lib/utils";

const COLORS = ["#b8402f", "#f3cd73", "#267a75", "#d9772b", "#3a6ea5"];

export function Burst({
  pieces = 10,
  spread = 54,
  top = "50%",
  big = false,
  delay = 0,
  className,
}: {
  pieces?: number;
  /** Distance parcourue par les éclats, en pixels. */
  spread?: number;
  /** Hauteur du point de départ dans le parent. */
  top?: string;
  /** Confettis (plus gros, plus lents) plutôt qu'étincelles. */
  big?: boolean;
  /** Attente avant le jaillissement, en millisecondes. */
  delay?: number;
  className?: string;
}) {
  return (
    <span aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-visible", className)}>
      {Array.from({ length: pieces }, (_, k) => {
        const angle = (k / pieces) * Math.PI * 2;
        const dist = spread * (big ? 1 + (k % 4) * 0.25 : 1);
        return (
          <span
            key={k}
            className={cn("mpg-burst", k % 3 === 0 ? "rounded-full" : "rounded-[2px]")}
            style={
              {
                backgroundColor: COLORS[k % COLORS.length],
                animationDelay: `${delay + (k % 5) * 30}ms`,
                "--burst-y": top,
                "--burst-w": big ? "10px" : "7px",
                "--burst-h": big ? "16px" : "11px",
                "--burst-ms": big ? "1300ms" : "700ms",
                "--dx": `${Math.round(Math.cos(angle) * dist)}px`,
                "--dy": `${Math.round(Math.sin(angle) * dist * (big ? 1 : 0.7) - (big ? 50 : 0))}px`,
                "--r": `${(k % 2 ? 1 : -1) * (180 + k * 25)}deg`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </span>
  );
}
