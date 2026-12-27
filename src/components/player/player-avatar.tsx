// Le jeton d'un joueur.
//
// Un ami du carnet : son dé posé sur un disque de couleur, cerné d'encre,
// avec son initiale dans une pastille (cf. lib/player-look.ts). Le dé et
// la couleur sont choisis sur sa fiche ; deux amis n'ont jamais le même
// couple. L'aplat cerné d'encre veut dire « une personne » — un tag, lui,
// est une pilule à liseré fin.
//
// Selon la taille :
//   - 40 px et plus : le dé, la couleur, l'initiale en pastille, et les
//     signes du moment (couronne du champion du mois, série de victoires) ;
//   - en dessous : le dé ne se lit plus, on ne garde que le disque de
//     couleur et l'initiale au centre. C'est elle qui identifie, même sans
//     la couleur.
//
// Quelqu'un qui n'est pas au carnet (un invité de soirée), ou un ami sans
// jeton choisi : dé tiré de son prénom, sur un jeton neutre en papier.
//
// Le jeton est retrouvé par le prénom (usePlayerLook), d'où le composant
// client : il lit les jetons posés par le layout du propriétaire.
//
// Le dé garde ses propres couleurs : il est posé sur un rond blanc, à
// l'intérieur du disque. La couleur du disque fait un anneau autour. Mélangé
// au disque, un dé bleu sur moutarde tirait vers le vert, et deux dés de
// couleurs différentes finissaient par se ressembler. Les disques restent
// clairs dans les deux thèmes, comme une photo de profil posée sur la page.

"use client";

import Image from "next/image";
import { AVATAR_IMAGES, avatarTraits } from "@/lib/player-avatar";
import { avatarColorValue, soloInitial } from "@/lib/player-look";
import { usePlayerLook } from "@/components/player/player-looks";
import { cn } from "@/lib/utils";

/** En dessous, le dé s'efface au profit de l'initiale. */
const DIE_MIN_SIZE = 40;
/**
 * La part du disque occupée par le rond blanc du dé : le reste fait
 * l'anneau de couleur, assez large pour se lire à 40 px.
 */
const INNER_RATIO = 0.74;

type Props = {
  name: string;
  /** Taille en pixels. 40 par défaut — la ligne de liste. */
  size?: number;
  className?: string;
  /** Taille CSS pour les compositions fluides (par ex. une carte story).
   *  size reste la taille intrinsèque de l'image. Le jeton ET ses
   *  décorations doivent suivre la même échelle. */
  responsiveSize?: string;
  /**
   * Par défaut l'avatar est décoratif : le prénom est presque toujours
   * écrit juste à côté, et le répéter au lecteur d'écran est du bruit.
   * Passe `false` quand il apparaît seul.
   */
  decorative?: boolean;
  /**
   * Un jeton à montrer tel quel, sans chercher celui du prénom : l'aperçu
   * du sélecteur, sur la fiche d'un ami.
   */
  look?: { die: number | null; color: string | null };
  /** Sans couronne ni série : dans une pile serrée, ou un aperçu. */
  plain?: boolean;
};

export function PlayerAvatar({
  name,
  size = 40,
  className,
  responsiveSize,
  decorative = true,
  look: forced,
  plain = false,
}: Props) {
  const found = usePlayerLook(name);
  const die = forced?.die ?? found?.die ?? null;
  const color = avatarColorValue(forced?.color ?? found?.color);
  const initial = found?.initial ?? soloInitial(name);
  const image = die ? AVATAR_IMAGES[die - 1]! : avatarTraits(name).image;
  const crown = !plain && (found?.crown ?? false);
  const streak = plain ? 0 : (found?.streak ?? 0);

  const showDie = size >= DIE_MIN_SIZE;
  // Le liseré et la pastille suivent la taille du jeton.
  const border = size >= 56 ? 3 : 2;
  // Assez grande pour se lire à 40 px : c'est elle qui identifie.
  const badge = Math.max(20, Math.round(size * 0.46));
  const measure = (ratio: number, px: number) =>
    responsiveSize ? `calc(${responsiveSize} * ${ratio})` : px;

  // Ce que dit le jeton à un lecteur d'écran, quand il est seul.
  const label = [
    `Jeton de ${name}`,
    crown ? "champion du mois" : null,
    streak ? `${streak} victoires d'affilée` : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      className={cn(
        "relative inline-flex shrink-0 select-none [-webkit-touch-callout:none]",
        className,
      )}
      style={{ width: responsiveSize ?? size, height: responsiveSize ?? size }}
    >
      <span
        className={cn(
          "flex size-full items-center justify-center overflow-hidden rounded-full",
          color ? "border-ink" : "border-paper-edge bg-paper",
          // La série en cours : un anneau moutarde autour du jeton.
          streak > 0 && showDie && "ring-[3px] ring-mustard-400 ring-offset-2 ring-offset-background",
        )}
        style={{
          borderWidth: color ? border : 1,
          backgroundColor: color ?? undefined,
        }}
      >
        {showDie ? (
          // Le rond blanc : le dé y garde ses couleurs. Sans jeton choisi,
          // il remplit tout le disque, déjà en papier.
          <span
            className="flex items-center justify-center overflow-hidden rounded-full bg-white"
            style={{
              width: color ? `${INNER_RATIO * 100}%` : "100%",
              height: color ? `${INNER_RATIO * 100}%` : "100%",
            }}
          >
            <Image
              src={image}
              width={size}
              height={size}
              // Les fichiers font déjà 256 px et une dizaine de Ko.
              unoptimized
              alt=""
              // Pas d'appui long ni de glisser-déposer de l'image sous le
              // doigt : c'est un visage, pas un fichier.
              draggable={false}
              className="size-full object-cover"
            />
          </span>
        ) : (
          <span
            className="font-heading leading-none font-black text-ink"
            style={{ fontSize: Math.max(10, Math.round(size * 0.46)) }}
          >
            {initial}
          </span>
        )}
      </span>

      {/* L'initiale, en pastille d'encre : ce qui se lit sans la couleur. */}
      {showDie ? (
        <span
          // Encre en clair ; en sombre, l'encre se fondrait dans la nuit :
          // la pastille passe en clair.
          className="absolute flex items-center justify-center rounded-full border-2 border-background bg-ink font-heading leading-none font-extrabold text-ink-foreground dark:bg-foreground dark:text-background"
          style={{
            width: measure(0.46, badge),
            height: measure(0.46, badge),
            right: measure(-0.129, -Math.round(badge * 0.28)),
            bottom: measure(-0.129, -Math.round(badge * 0.28)),
            fontSize: measure(initial.length > 1 ? 0.23 : 0.276, Math.max(10, Math.round(badge * (initial.length > 1 ? 0.5 : 0.6)))),
          }}
        >
          {initial}
        </span>
      ) : null}

      {/* La couronne du champion du mois. */}
      {crown && showDie ? (
        <svg
          viewBox="0 0 34 24"
          aria-hidden
          className="absolute left-1/2 -translate-x-1/2"
          style={{ width: measure(0.56, size * 0.56), top: measure(-0.3, -size * 0.3) }}
        >
          <path
            d="M3 21 1 6l9 7 7-11 7 11 9-7-2 15z"
            className="fill-mustard-400 stroke-ink"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      ) : null}

      {/* La série : son chiffre, en haut à gauche. */}
      {streak > 0 && showDie ? (
        <span
          className="absolute flex items-center justify-center rounded-full border-2 border-ink bg-mustard-400 px-1 font-bold leading-none text-ink tabular-nums"
          style={{
            height: measure(0.36, Math.max(16, Math.round(size * 0.36))),
            left: measure(-0.16, -Math.round(size * 0.16)),
            top: measure(-0.16, -Math.round(size * 0.16)),
            fontSize: measure(0.2, Math.max(10, Math.round(size * 0.2))),
          }}
        >
          ×{streak}
        </span>
      ) : null}
    </span>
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
    // Les prénoms ne sont pas écrits à côté : la pile les dit elle-même.
    <div
      role="img"
      aria-label={names.join(", ")}
      className={cn("flex items-center", className)}
    >
      {shown.map((name, i) => (
        <PlayerAvatar
          key={`${name}-${i}`}
          name={name}
          size={size}
          plain
          className={cn(
            "rounded-full ring-2 ring-background",
            i > 0 && "-ml-2",
          )}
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
