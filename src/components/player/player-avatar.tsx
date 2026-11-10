// Le jeton d'un joueur, dessiné en SVG à partir de son prénom.
//
// Server Component : aucun JavaScript envoyé au navigateur, aucune requête
// réseau, aucun fichier. Le SVG part dans le HTML avec le reste de la page.
//
// Un jeton de jeu : un disque à la couleur du joueur, cerclé de papier
// (les couleurs `paper` des cartes de jeu, claires dans les deux thèmes),
// son initiale en capitales étroites, et un rang de pointillés comme sur
// la tranche d'un jeton. La couleur et la lettre viennent de
// lib/player-avatar.ts.

import { avatarTraits } from "@/lib/player-avatar";
import { cn } from "@/lib/utils";

/** En dessous, les pointillés ne sont plus qu'un bruit : on les retire. */
const DETAIL_MIN_SIZE = 28;

type Props = {
  name: string;
  /** Taille en pixels. 40 par défaut — la ligne de liste. */
  size?: number;
  className?: string;
  /**
   * Par défaut l'avatar est décoratif : le prénom est presque toujours
   * écrit juste à côté, et le répéter au lecteur d'écran est du bruit.
   * Passe `false` quand il apparaît seul.
   */
  decorative?: boolean;
};

export function PlayerAvatar({
  name,
  size = 40,
  className,
  decorative = true,
}: Props) {
  const t = avatarTraits(name);
  const label = `Vignette de ${name}`;

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={cn("shrink-0 rounded-full", className)}
      role={decorative ? "presentation" : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : label}
    >
      {decorative ? null : <title>{label}</title>}

      {/* Le cercle de papier : il détache le jeton du sol clair comme du
          sol ardoise, sans contour noir. Son liseré n'existe qu'en clair
          (--paper-edge), où le papier est presque de la couleur du sol. */}
      <circle
        cx="50"
        cy="50"
        r="49"
        fill="var(--paper)"
        stroke="var(--paper-edge)"
        strokeWidth="2"
      />
      <circle cx="50" cy="50" r="40" fill={t.color} />
      {size >= DETAIL_MIN_SIZE ? (
        <circle
          cx="50"
          cy="50"
          r="33.5"
          fill="none"
          stroke="var(--paper)"
          strokeWidth="1.6"
          // 24 tirets sur le tour (2π × 33,5 ≈ 210,5).
          strokeDasharray="3.5 5.27"
          opacity="0.7"
        />
      ) : null}
      {/* L'initiale, dans la police des titres. y = 68 : une capitale de
          52 px fait environ 36 px de haut, elle est donc centrée sur 50. */}
      <text
        x="50"
        y="68"
        textAnchor="middle"
        fontSize="52"
        fill="var(--paper)"
        style={{
          fontFamily: "var(--font-archivo), sans-serif",
          fontStretch: "62.5%",
          fontWeight: 900,
        }}
      >
        {t.initial}
      </text>
    </svg>
  );
}

/**
 * Rangée de jetons qui se chevauchent — pour dire « ces quatre-là »
 * sans écrire quatre prénoms. Au-delà de `max`, on compte le reste.
 */
export function PlayerAvatarStack({
  names,
  size = 32,
  max = 4,
  className,
}: {
  names: string[];
  size?: number;
  max?: number;
  className?: string;
}) {
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;

  return (
    <div className={cn("flex items-center", className)}>
      {shown.map((name, i) => (
        <PlayerAvatar
          key={`${name}-${i}`}
          name={name}
          size={size}
          className={cn("ring-2 ring-background", i > 0 && "-ml-2")}
        />
      ))}
      {rest > 0 ? (
        <span
          className="-ml-2 grid shrink-0 place-items-center rounded-full bg-muted font-heading text-xs font-bold text-muted-foreground ring-2 ring-background"
          style={{ width: size, height: size }}
        >
          +{rest}
        </span>
      ) : null}
    </div>
  );
}
