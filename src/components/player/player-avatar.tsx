// Le pion d'un joueur, dessiné en SVG à partir de son prénom.
//
// Server Component : aucun JavaScript envoyé au navigateur, aucune requête
// réseau, aucun fichier. Le SVG part dans le HTML avec le reste de la page.
//
// Un meeple, le pion des jeux de société, à la couleur du joueur, posé
// sur un disque de papier (les couleurs `paper` des cartes de jeu, claires
// dans les deux thèmes), avec son initiale sur la poitrine en capitales
// étroites. La couleur et la lettre viennent de lib/player-avatar.ts.
//
// Version d'attente : le dessin est appelé à être retravaillé. Le jeton à
// initiale seule (disque plein, lettre en grand) avait été essayé et
// écarté au profit du meeple.

import { avatarTraits } from "@/lib/player-avatar";
import { cn } from "@/lib/utils";

/** En dessous, l'initiale ne se lit plus sur le pion : on la retire. */
const INITIAL_MIN_SIZE = 28;

/**
 * Le meeple, dans le carré 0..100 : tête ronde, bras écartés, jambes en
 * trapèze. Centré, il laisse une marge de papier tout autour.
 */
const MEEPLE =
  "M50 13 C42.3 13 37 18.3 37 25.2 C37 29.6 39 33 41.9 35.3 L24.5 41.6 C17.6 44.1 14.6 48.6 16.3 53.2 C18 57.8 23.4 58.3 28.8 56.2 L36.6 53.2 L27.6 79.4 C25.9 84.2 28.5 87 33 87 L43 87 C45.1 87 46.4 85.8 47.2 83.6 L50 75 L52.8 83.6 C53.6 85.8 54.9 87 57 87 L67 87 C71.5 87 74.1 84.2 72.4 79.4 L63.4 53.2 L71.2 56.2 C76.6 58.3 82 57.8 83.7 53.2 C85.4 48.6 82.4 44.1 75.5 41.6 L58.1 35.3 C61 33 63 29.6 63 25.2 C63 18.3 57.7 13 50 13 Z";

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

      {/* Le disque de papier : il détache le pion du sol clair comme du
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
      <path d={MEEPLE} fill={t.color} />
      {size >= INITIAL_MIN_SIZE ? (
        // L'initiale sur la poitrine, dans la police des titres.
        <text
          x="50"
          y="60"
          textAnchor="middle"
          fontSize="24"
          fill="var(--paper)"
          style={{
            fontFamily: "var(--font-archivo), sans-serif",
            fontStretch: "62.5%",
            fontWeight: 900,
          }}
        >
          {t.initial}
        </text>
      ) : null}
    </svg>
  );
}

/**
 * Rangée de pions qui se chevauchent — pour dire « ces quatre-là »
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
