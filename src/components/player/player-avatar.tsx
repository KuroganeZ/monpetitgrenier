// Le personnage d'un joueur, dessiné en SVG à partir de son prénom.
//
// Server Component : aucun JavaScript envoyé au navigateur, aucune requête
// réseau, aucun fichier. Le SVG part dans le HTML avec le reste de la page.
//
// Style : dessin animé américain des années 30-50 (école « rubber hose »).
// Trois règles tiennent tout le reste :
//   1. un contour noir épais sur chaque forme — c'est LA signature ;
//   2. de grands yeux ovales blancs à pupille noire ;
//   3. des aplats, jamais de dégradé ni d'ombre.
//
// La troupe remplace la galerie d'humains coiffés différemment de la
// première version : à 24 px, une coiffure ne se lit pas, une silhouette
// oui. Un chat, un robot, un fantôme et une tasse restent reconnaissables
// en vignette là où quatre têtes rondes se confondaient.

import { avatarTraits, type AvatarTraits } from "@/lib/player-avatar";
import { cn } from "@/lib/utils";

const INK = "#1A1A1A";
const CREAM = "#F8F1DE";
const WHITE = "#FFFFFF";
const ROSE = "#F2A0A0";
const TONGUE = "#E05A4A";

/**
 * Épaisseur du contour. Constante sur tout le dessin : c'est ce qui donne
 * l'unité de l'ensemble, et l'inégalité d'épaisseur est le premier signe
 * qui trahit une imitation du style.
 */
const LW = 3.4;

/** Réglages communs à toutes les formes contournées. */
const outlined = {
  stroke: INK,
  strokeWidth: LW,
  strokeLinejoin: "round" as const,
  strokeLinecap: "round" as const,
};

/* ── Traits de visage, partagés par toute la troupe ──────────────────── */

function Eyes({ t, cx = 50, cy = 46, gap = 9 }: {
  t: AvatarTraits;
  cx?: number;
  cy?: number;
  gap?: number;
}) {
  const l = cx - gap;
  const r = cx + gap;

  if (t.eyes === "clin") {
    return (
      <g>
        <ellipse cx={l} cy={cy} rx="7" ry="8.5" fill={WHITE} {...outlined} />
        <ellipse cx={l + 1} cy={cy + 1} rx="3.2" ry="4" fill={INK} />
        <path
          d={`M${r - 6} ${cy} Q${r} ${cy - 5} ${r + 6} ${cy}`}
          fill="none"
          stroke={INK}
          strokeWidth={LW}
          strokeLinecap="round"
        />
      </g>
    );
  }

  if (t.eyes === "mi-clos") {
    return (
      <g>
        <path d={`M${l - 6} ${cy} Q${l} ${cy - 6} ${l + 6} ${cy}`} fill="none" stroke={INK} strokeWidth={LW} strokeLinecap="round" />
        <path d={`M${r - 6} ${cy} Q${r} ${cy - 6} ${r + 6} ${cy}`} fill="none" stroke={INK} strokeWidth={LW} strokeLinecap="round" />
      </g>
    );
  }

  if (t.eyes === "etoiles") {
    return (
      <g>
        <ellipse cx={l} cy={cy} rx="7" ry="8.5" fill={WHITE} {...outlined} />
        <ellipse cx={r} cy={cy} rx="7" ry="8.5" fill={WHITE} {...outlined} />
        <path d={`M${l} ${cy - 4} l1.4 2.8 3 .4-2.2 2.1.6 3-2.8-1.5-2.8 1.5.6-3-2.2-2.1 3-.4Z`} fill={INK} />
        <path d={`M${r} ${cy - 4} l1.4 2.8 3 .4-2.2 2.1.6 3-2.8-1.5-2.8 1.5.6-3-2.2-2.1 3-.4Z`} fill={INK} />
      </g>
    );
  }

  // « grands » : les yeux par défaut du style.
  return (
    <g>
      <ellipse cx={l} cy={cy} rx="7" ry="8.5" fill={WHITE} {...outlined} />
      <ellipse cx={r} cy={cy} rx="7" ry="8.5" fill={WHITE} {...outlined} />
      <ellipse cx={l + 1} cy={cy + 1} rx="3.2" ry="4" fill={INK} />
      <ellipse cx={r - 1} cy={cy + 1} rx="3.2" ry="4" fill={INK} />
    </g>
  );
}

/** Sourire ouvert avec la langue — l'expression par défaut de l'époque. */
function Smile({ cx = 50, cy = 62, w = 13 }: { cx?: number; cy?: number; w?: number }) {
  return (
    <g>
      <path
        d={`M${cx - w} ${cy} Q${cx} ${cy + 13} ${cx + w} ${cy} Z`}
        fill={INK}
        stroke={INK}
        strokeWidth={LW}
        strokeLinejoin="round"
      />
      <path
        d={`M${cx - 5} ${cy + 7} Q${cx} ${cy + 12} ${cx + 5} ${cy + 7} Z`}
        fill={TONGUE}
      />
    </g>
  );
}

function Cheeks({ cx = 50, cy = 58, spread = 20 }: { cx?: number; cy?: number; spread?: number }) {
  return (
    <g fill={ROSE} opacity="0.85">
      <ellipse cx={cx - spread} cy={cy} rx="5" ry="3.4" />
      <ellipse cx={cx + spread} cy={cy} rx="5" ry="3.4" />
    </g>
  );
}

/* ── La troupe ───────────────────────────────────────────────────────── */

function Chat({ t }: { t: AvatarTraits }) {
  return (
    <g>
      <path d="M30 32 L28 14 L44 24 Z" fill={CREAM} {...outlined} />
      <path d="M70 32 L72 14 L56 24 Z" fill={CREAM} {...outlined} />
      <ellipse cx="50" cy="52" rx="27" ry="24" fill={CREAM} {...outlined} />
      <Cheeks cy={60} spread={19} />
      <Eyes t={t} cy={48} />
      <path d="M50 58 l-3 -3 h6 Z" fill={INK} />
      <Smile cy={64} w={11} />
      <g stroke={INK} strokeWidth="2" strokeLinecap="round">
        <path d="M24 60 H12" /><path d="M25 66 H14" />
        <path d="M76 60 H88" /><path d="M75 66 H86" />
      </g>
    </g>
  );
}

function Robot({ t }: { t: AvatarTraits }) {
  return (
    <g>
      <path d="M50 20 V10" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="50" cy="8" r="4.5" fill="#E8544A" {...outlined} />
      <rect x="24" y="26" width="52" height="48" rx="9" fill="#C9D4DC" {...outlined} />
      <rect x="14" y="44" width="10" height="16" rx="4" fill="#C9D4DC" {...outlined} />
      <rect x="76" y="44" width="10" height="16" rx="4" fill="#C9D4DC" {...outlined} />
      <Eyes t={t} cy={46} />
      <path d="M38 62 H62" stroke={INK} strokeWidth={LW} strokeLinecap="round" />
      <g stroke={INK} strokeWidth="2">
        <path d="M44 62 V68" /><path d="M50 62 V68" /><path d="M56 62 V68" />
      </g>
      <path d="M38 68 H62" stroke={INK} strokeWidth={LW} strokeLinecap="round" />
    </g>
  );
}

function Fantome({ t }: { t: AvatarTraits }) {
  return (
    <g>
      <path
        d="M24 56 Q24 22 50 22 Q76 22 76 56 L76 84 L68 76 L60 84 L50 76 L40 84 L32 76 L24 84 Z"
        fill={WHITE}
        {...outlined}
      />
      <Cheeks cy={58} spread={18} />
      <Eyes t={t} cy={46} />
      <Smile cy={62} w={10} />
    </g>
  );
}

function Crocodile({ t }: { t: AvatarTraits }) {
  // Vu de face : crâne large en haut, museau distinct en bas.
  // La première version posait le museau à l'horizontale sur toute la
  // largeur — ça se lisait comme un blob vert, et les yeux s'y perdaient.
  return (
    <g>
      <g fill="#4E8239" stroke={INK} strokeWidth="2.4">
        <path d="M28 24 l5 -9 5 9 Z" />
        <path d="M45 20 l5 -9 5 9 Z" />
        <path d="M62 24 l5 -9 5 9 Z" />
      </g>
      <path d="M20 48 Q20 22 50 22 Q80 22 80 48 Z" fill="#6BA84F" {...outlined} />
      <Eyes t={t} cy={38} gap={13} />
      <path d="M30 48 H70 Q76 48 76 60 L74 76 Q50 82 26 76 L24 60 Q24 48 30 48 Z" fill="#8CC46A" {...outlined} />
      <g fill={INK}>
        <ellipse cx="42" cy="56" rx="2.6" ry="2" />
        <ellipse cx="58" cy="56" rx="2.6" ry="2" />
      </g>
      <path d="M30 66 H70" stroke={INK} strokeWidth={LW} strokeLinecap="round" />
      <g fill={WHITE} stroke={INK} strokeWidth="1.8">
        <path d="M36 66 l4 8 4 -8 Z" />
        <path d="M50 66 l4 8 4 -8 Z" />
        <path d="M62 66 l4 7 4 -7 Z" />
      </g>
    </g>
  );
}

function Tasse({ t }: { t: AvatarTraits }) {
  return (
    <g>
      <path d="M74 46 Q90 46 90 58 Q90 70 74 70" fill="none" {...outlined} />
      <path d="M26 26 H74 L70 82 Q50 88 30 82 Z" fill={CREAM} {...outlined} />
      <ellipse cx="50" cy="26" rx="24" ry="7" fill={WHITE} {...outlined} />
      <Cheeks cy={60} spread={17} />
      <Eyes t={t} cy={48} />
      <Smile cy={64} w={10} />
    </g>
  );
}

function Pingouin({ t }: { t: AvatarTraits }) {
  return (
    <g>
      <ellipse cx="50" cy="52" rx="28" ry="27" fill={INK} {...outlined} />
      <ellipse cx="50" cy="56" rx="19" ry="22" fill={WHITE} stroke={INK} strokeWidth="2.4" />
      <Eyes t={t} cy={46} gap={8} />
      <path d="M42 58 H58 L50 70 Z" fill="#F2A83E" {...outlined} />
      <Cheeks cy={62} spread={18} />
    </g>
  );
}

function Chien({ t }: { t: AvatarTraits }) {
  return (
    <g>
      <ellipse cx="22" cy="52" rx="10" ry="19" fill="#C08B4A" {...outlined} />
      <ellipse cx="78" cy="52" rx="10" ry="19" fill="#C08B4A" {...outlined} />
      <ellipse cx="50" cy="48" rx="26" ry="24" fill={CREAM} {...outlined} />
      <ellipse cx="50" cy="63" rx="15" ry="11" fill={WHITE} stroke={INK} strokeWidth="2.4" />
      <Eyes t={t} cy={42} />
      <ellipse cx="50" cy="57" rx="5" ry="4" fill={INK} />
      <path d="M50 60 V66" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M44 68 Q50 74 56 68" fill={TONGUE} stroke={INK} strokeWidth="2.2" />
    </g>
  );
}

function Crane({ t }: { t: AvatarTraits }) {
  return (
    <g>
      <path d="M24 46 Q24 20 50 20 Q76 20 76 46 Q76 62 66 66 L66 76 Q50 82 34 76 L34 66 Q24 62 24 46 Z" fill={CREAM} {...outlined} />
      <Eyes t={t} cy={44} />
      <path d="M47 56 l3 -5 3 5 Z" fill={INK} />
      <g stroke={INK} strokeWidth="2.2">
        <path d="M38 68 H62" />
        <path d="M44 68 V76" /><path d="M50 68 V78" /><path d="M56 68 V76" />
      </g>
    </g>
  );
}

function Cactus({ t }: { t: AvatarTraits }) {
  // Tronc élargi et visage remonté : la première version était un poteau
  // étroit dont le visage tombait sous le centre du disque, et l'ensemble
  // se lisait comme une croix verte.
  return (
    <g>
      <path d="M32 34 Q32 18 50 18 Q68 18 68 34 V88 H32 Z" fill="#5C9E3F" {...outlined} />
      <path d="M32 48 H22 Q12 48 12 58 Q12 68 22 68 H32" fill="#5C9E3F" {...outlined} />
      <path d="M68 42 H78 Q88 42 88 52 Q88 62 78 62 H68" fill="#5C9E3F" {...outlined} />
      <circle cx="50" cy="16" r="8" fill="#E8544A" {...outlined} />
      <Eyes t={t} cy={42} gap={9} />
      <Cheeks cy={56} spread={15} />
      <Smile cy={58} w={9} />
    </g>
  );
}

function Fleur({ t }: { t: AvatarTraits }) {
  const petales = [0, 60, 120, 180, 240, 300];
  return (
    <g>
      <path d="M50 68 V92" stroke="#4E8239" strokeWidth="5" strokeLinecap="round" />
      <g fill="#F2B32E" {...outlined}>
        {petales.map((a) => (
          <ellipse key={a} cx="50" cy="24" rx="10" ry="15" transform={`rotate(${a} 50 48)`} />
        ))}
      </g>
      <circle cx="50" cy="48" r="20" fill={CREAM} {...outlined} />
      <Eyes t={t} cy={45} gap={8} />
      <Cheeks cy={56} spread={13} />
      <Smile cy={57} w={7} />
    </g>
  );
}

function Poisson({ t }: { t: AvatarTraits }) {
  return (
    <g>
      <path d="M78 34 L94 50 L78 66 Z" fill="#5FA8D9" {...outlined} />
      <ellipse cx="46" cy="50" rx="34" ry="25" fill="#7CC0E8" {...outlined} />
      <path d="M46 25 Q52 14 60 26" fill="#5FA8D9" {...outlined} />
      <Eyes t={t} cx={38} cy={44} gap={10} />
      <Cheeks cx={38} cy={58} spread={16} />
      <path d="M20 56 Q26 64 34 56" fill="none" stroke={INK} strokeWidth={LW} strokeLinecap="round" />
      <g fill={WHITE} opacity="0.9">
        <circle cx="14" cy="30" r="3.4" /><circle cx="22" cy="22" r="2.4" />
      </g>
    </g>
  );
}

function Bombe({ t }: { t: AvatarTraits }) {
  return (
    <g>
      <path d="M60 22 Q72 12 78 20" fill="none" stroke="#8A7A5C" strokeWidth="3.4" strokeLinecap="round" />
      <g fill="#F2B32E">
        <path d="M78 20 l2.6 5.2 5.4.8-4 3.8 1 5.4-5-2.6-5 2.6 1-5.4-4-3.8 5.4-.8Z" />
      </g>
      <circle cx="48" cy="56" r="30" fill="#3A3A3A" {...outlined} />
      <rect x="54" y="20" width="12" height="10" rx="3" fill="#2A2A2A" {...outlined} />
      <Eyes t={t} cx={48} cy={50} />
      <Smile cx={48} cy={64} w={11} />
    </g>
  );
}

const CAST: Record<AvatarTraits["character"], (p: { t: AvatarTraits }) => React.ReactElement> = {
  chat: Chat,
  robot: Robot,
  fantome: Fantome,
  crocodile: Crocodile,
  tasse: Tasse,
  pingouin: Pingouin,
  chien: Chien,
  crane: Crane,
  cactus: Cactus,
  fleur: Fleur,
  poisson: Poisson,
  bombe: Bombe,
};

/* ── Accessoires ─────────────────────────────────────────────────────── */

function Accessory({ t }: { t: AvatarTraits }) {
  switch (t.accessory) {
    case "haut-de-forme":
      return (
        <g>
          <path d="M30 26 H70 L66 28 H34 Z" fill={INK} {...outlined} />
          <rect x="18" y="24" width="64" height="6" rx="3" fill={INK} {...outlined} />
          <path d="M34 24 V4 H66 V24 Z" fill={INK} {...outlined} />
          <rect x="34" y="12" width="32" height="6" fill="#E8544A" />
          <rect x="46" y="11" width="9" height="8" rx="1.5" fill="#F2B32E" stroke={INK} strokeWidth="1.8" />
        </g>
      );
    case "casquette":
      return (
        <g>
          <path d="M26 24 Q28 4 50 4 Q72 4 74 24 Z" fill="#E8544A" {...outlined} />
          <path d="M74 18 H92 Q94 24 88 26 L74 26 Z" fill="#E8544A" {...outlined} />
          <path d="M50 4 V24" stroke={INK} strokeWidth="1.8" />
          <circle cx="50" cy="4" r="3.4" fill={WHITE} {...outlined} />
        </g>
      );
    case "helice":
      return (
        <g>
          <path d="M32 22 Q34 6 50 6 Q66 6 68 22 Z" fill="#4A7BC8" {...outlined} />
          <path d="M50 6 V0" stroke={INK} strokeWidth="2.4" />
          <ellipse cx="38" cy="-1" rx="10" ry="3.4" fill="#E8544A" {...outlined} />
          <ellipse cx="62" cy="-1" rx="10" ry="3.4" fill="#F2B32E" {...outlined} />
        </g>
      );
    case "noeud":
      return (
        <g fill="#E8544A" {...outlined}>
          <path d="M38 84 L50 90 L38 96 Z" />
          <path d="M62 84 L50 90 L62 96 Z" />
          <circle cx="50" cy="90" r="4" />
        </g>
      );
    case "aucun":
    default:
      return null;
  }
}

/** Décor de fond : étoiles ou traits d'exclamation, comme sur une affiche. */
function Sparkle({ t }: { t: AvatarTraits }) {
  if (t.sparkle === "etoiles") {
    return (
      <g fill="#F7E6A8" opacity="0.95">
        <path d="M16 22 l2 4.4 4.6.7-3.4 3.2.8 4.6-4-2.2-4 2.2.8-4.6-3.4-3.2 4.6-.7Z" />
        <path d="M86 68 l1.5 3.2 3.4.5-2.5 2.4.6 3.4-3-1.6-3 1.6.6-3.4-2.5-2.4 3.4-.5Z" />
      </g>
    );
  }
  if (t.sparkle === "traits") {
    return (
      <g stroke={INK} strokeWidth="3.4" strokeLinecap="round" opacity="0.75">
        <path d="M84 22 L92 16" />
        <path d="M87 32 L96 30" />
        <path d="M80 14 L84 6" />
      </g>
    );
  }
  return null;
}

/* ── Le composant ────────────────────────────────────────────────────── */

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
  const Personnage = CAST[t.character];
  const label = `Vignette de ${name}`;
  const clipId = `mpg-av-${t.character}-${t.background.slice(1)}-${t.eyes}`;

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

      <defs>
        {/* Le disque découpe tout : les personnages débordent volontairement
            du cadre (une hélice, une queue de poisson), et c'est le
            découpage qui produit la composition serrée du style. */}
        <clipPath id={clipId}>
          <circle cx="50" cy="50" r="50" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <rect width="100" height="100" fill={t.background} />
        <Sparkle t={t} />
        {/* Agrandissement depuis le centre : dessinés à l'échelle 1, les
            personnages laissaient une marge vide tout autour du disque et
            paraissaient flotter. Le style veut un cadrage serré, quitte à
            ce qu'une oreille ou une hélice sorte du cadre — c'est le
            découpage circulaire qui fait la composition. */}
        <g transform="translate(50 50) scale(1.12) translate(-50 -50)">
          <Personnage t={t} />
          <Accessory t={t} />
        </g>
      </g>

      {/* Cerne extérieur : le même noir que les contours, pour que la
          vignette se détache d'un fond clair comme d'un fond sombre. */}
      <circle
        cx="50"
        cy="50"
        r="48.5"
        fill="none"
        stroke={INK}
        strokeWidth="3"
      />
    </svg>
  );
}

/**
 * Rangée de personnages qui se chevauchent — pour dire « ces quatre-là »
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
