// Le bonhomme d'un joueur, dessiné en SVG à partir de son prénom.
//
// Server Component : aucun JavaScript envoyé au navigateur, aucune requête
// réseau, aucun fichier. Le SVG fait quelques centaines d'octets et part
// dans le HTML avec le reste de la page.
//
// Le style est celui des dessins animés des années 50 : des aplats, des
// formes géométriques, et un léger décalage de couleur derrière la tête
// comme sur une affiche mal repérée à l'impression. Pas d'ombre, pas de
// dégradé — c'est ce qui fait l'époque.
//
// La composition est tête + buste, et pas une tête seule. Première version
// essayée sans buste : les accessoires posés sous le menton flottaient
// dans le vide, et le col blanc se lisait comme une bouche pleine de dents
// une fois le cadrage rond appliqué. Les épaules ancrent la tête et
// donnent un endroit où poser un nœud papillon ou un foulard.

import { avatarTraits, type AvatarTraits } from "@/lib/player-avatar";
import { cn } from "@/lib/utils";

const INK = "#23201C";

/** Le buste. Toujours dessiné en premier, la tête vient par-dessus. */
function Bust({ t }: { t: AvatarTraits }) {
  return (
    <path d="M14 100 Q14 76 50 76 Q86 76 86 100 Z" fill={t.garment} />
  );
}

/** Contour de la tête. Toutes plus larges que hautes — c'est la signature. */
function Head({ t, fill }: { t: AvatarTraits; fill: string }) {
  switch (t.head) {
    case "carre":
      return <rect x="28" y="22" width="44" height="42" rx="9" fill={fill} />;
    case "oeuf":
      return <ellipse cx="50" cy="43" rx="20" ry="24" fill={fill} />;
    case "poire":
      // Crâne étroit, mâchoire large : le visage « brave type ».
      return <path d="M34 26 Q50 18 66 26 L71 52 Q50 70 29 52 Z" fill={fill} />;
    case "large":
    default:
      return <ellipse cx="50" cy="43" rx="24" ry="21" fill={fill} />;
  }
}

/** Cheveux ou couvre-chef, posés sur le crâne. */
function Hair({ t }: { t: AvatarTraits }) {
  const fill = t.hair;
  switch (t.hairStyle) {
    case "brosse":
      return (
        <g fill={fill}>
          <rect x="29" y="19" width="42" height="9" rx="2" />
          <rect x="35" y="12" width="5" height="9" />
          <rect x="44" y="10" width="5" height="11" />
          <rect x="53" y="12" width="5" height="9" />
        </g>
      );
    case "meche":
      return (
        <path
          d="M27 31 Q30 14 51 14 Q72 14 73 29 Q61 20 45 25 Q34 28 27 31 Z"
          fill={fill}
        />
      );
    case "chignon":
      return (
        <g fill={fill}>
          <path d="M27 33 Q29 14 50 14 Q71 14 73 33 Q62 21 50 21 Q38 21 27 33 Z" />
          <circle cx="50" cy="9" r="7.5" />
        </g>
      );
    case "casquette":
      return (
        <g fill={fill}>
          <path d="M28 26 Q30 10 50 10 Q70 10 72 26 Z" />
          <rect x="22" y="24" width="56" height="6" rx="3" />
        </g>
      );
    case "boucles":
      return (
        <g fill={fill}>
          <circle cx="33" cy="26" r="8.5" />
          <circle cx="44" cy="18" r="9.5" />
          <circle cx="56" cy="18" r="9.5" />
          <circle cx="67" cy="26" r="8.5" />
        </g>
      );
    case "degarni":
    default:
      // Couronne de cheveux : une bande basse qui contourne le crâne nu.
      // La version « deux mèches » d'avant ressemblait à des cornes.
      return (
        <path
          d="M26 44 Q26 28 34 26 Q34 36 38 38 Q50 32 62 38 Q66 36 66 26 Q74 28 74 44 Q72 32 64 44 Q50 40 36 44 Q28 32 26 44 Z"
          fill={fill}
        />
      );
  }
}

/** Les yeux. Le regard porte le caractère, donc quatre variantes nettes. */
function Eyes({ t }: { t: AvatarTraits }) {
  switch (t.eyes) {
    case "arcs":
      return (
        <g stroke={INK} strokeWidth="2.8" fill="none" strokeLinecap="round">
          <path d="M39 44 Q43 39 47 44" />
          <path d="M53 44 Q57 39 61 44" />
        </g>
      );
    case "ronds":
      return (
        <g>
          <circle cx="42" cy="43" r="5.5" fill="#FFFFFF" stroke={INK} strokeWidth="1.8" />
          <circle cx="58" cy="43" r="5.5" fill="#FFFFFF" stroke={INK} strokeWidth="1.8" />
          <circle cx="43" cy="44" r="2.3" fill={INK} />
          <circle cx="59" cy="44" r="2.3" fill={INK} />
        </g>
      );
    case "clin":
      return (
        <g stroke={INK} strokeWidth="2.8" strokeLinecap="round">
          <path d="M39 43 Q43 38 47 43" fill="none" />
          <circle cx="58" cy="43" r="2.9" fill={INK} stroke="none" />
        </g>
      );
    case "points":
    default:
      return (
        <g fill={INK}>
          <circle cx="42" cy="43" r="3" />
          <circle cx="58" cy="43" r="3" />
        </g>
      );
  }
}

/** La bouche. Un trait suffit — c'est ce qui manquait le plus. */
function Mouth({ t }: { t: AvatarTraits }) {
  switch (t.mouth) {
    case "sourire":
      return (
        <path
          d="M45 55 Q50 59 55 55"
          stroke={INK}
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
        />
      );
    case "petit-o":
      return <ellipse cx="50" cy="56" rx="3" ry="3.6" fill={INK} />;
    case "sourire-large":
      return (
        <path
          d="M42 54 Q50 62 58 54 Z"
          fill={INK}
        />
      );
    case "trait":
    default:
      return (
        <path
          d="M45 56 H55"
          stroke={INK}
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
        />
      );
  }
}

/** Accessoire — posé sur le buste, sauf les lunettes. */
function Accessory({ t }: { t: AvatarTraits }) {
  switch (t.accessory) {
    case "noeud":
      return (
        <g fill="#C9573F">
          <path d="M41 84 L50 88 L41 92 Z" />
          <path d="M59 84 L50 88 L59 92 Z" />
          <rect x="47.5" y="85.5" width="5" height="5" rx="1.5" />
        </g>
      );
    case "lunettes":
      return (
        <g stroke={INK} strokeWidth="2.2" fill="none">
          <circle cx="42" cy="43" r="8" />
          <circle cx="58" cy="43" r="8" />
          <path d="M50.5 43 H49.5" />
          <path d="M34 42 L29 40" />
          <path d="M66 42 L71 40" />
        </g>
      );
    case "foulard":
      return (
        <path
          d="M32 80 Q50 90 68 80 L68 88 Q50 97 32 88 Z"
          fill="#D9A441"
        />
      );
    case "pull-col":
      // Col roulé : une bande claire qui suit l'encolure, franchement
      // au-dessus du buste pour qu'on ne la prenne pas pour une bouche.
      return (
        <path
          d="M36 78 Q50 86 64 78 L64 83 Q50 91 36 83 Z"
          fill="#F2E7D5"
          opacity="0.9"
        />
      );
    case "aucun":
    default:
      return null;
  }
}

/**
 * En dessous de 28 px, les traits se confondent : sur une planche d'essai
 * à 24 px, douze bonshommes distincts devenaient indistinguables. C'est le
 * plancher utile, pas une limite technique.
 */
export const AVATAR_MIN_SIZE = 28;

type Props = {
  name: string;
  /** Taille en pixels. 40 par défaut — la ligne de liste. Cf. AVATAR_MIN_SIZE. */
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

      <rect width="100" height="100" fill={t.background} />

      {/* Décalage de repérage : la même tête, en encre, glissée de deux ou
          trois unités. C'est ce qui donne l'air imprimé plutôt que vectoriel. */}
      <g transform={`translate(${t.offset.x} ${t.offset.y})`} opacity="0.18">
        <Head t={t} fill={INK} />
      </g>

      <Bust t={t} />
      <Head t={t} fill={t.skin} />
      <Hair t={t} />
      <Eyes t={t} />
      <Mouth t={t} />
      <Accessory t={t} />
    </svg>
  );
}

/**
 * Rangée de bonshommes qui se chevauchent — pour dire « ces quatre-là »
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
          className="-ml-2 grid shrink-0 place-items-center rounded-full bg-muted text-[11px] font-medium text-muted-foreground ring-2 ring-background"
          style={{ width: size, height: size }}
        >
          +{rest}
        </span>
      ) : null}
    </div>
  );
}
