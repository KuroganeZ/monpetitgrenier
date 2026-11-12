// Le dé d'un joueur, choisi à partir de son prénom (lib/player-avatar.ts).
//
// Une image ronde, sur fond de papier : les dés sont dessinés sur blanc,
// et le papier (les couleurs `paper` des cartes de jeu) reste clair dans
// les deux thèmes, comme une photo de profil posée sur la page. Son liseré
// n'existe qu'en clair (--paper-edge), où le papier est presque de la
// couleur du sol.
//
// next/image sans optimisation : les fichiers font déjà 256 px et une
// dizaine de Ko, l'optimiseur n'aurait rien à gagner. Utilisable côté
// serveur comme côté client.

import Image from "next/image";
import { avatarTraits } from "@/lib/player-avatar";
import { cn } from "@/lib/utils";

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

  return (
    <Image
      src={t.image}
      width={size}
      height={size}
      unoptimized
      alt={decorative ? "" : `Vignette de ${name}`}
      aria-hidden={decorative ? true : undefined}
      // Pas d'appui long ni de glisser-déposer de l'image sous le doigt :
      // c'est un visage, pas un fichier.
      draggable={false}
      className={cn(
        "shrink-0 rounded-full border border-paper-edge bg-paper object-cover select-none [-webkit-touch-callout:none]",
        className,
      )}
    />
  );
}

/**
 * Rangée de dés qui se chevauchent — pour dire « ces quatre-là »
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
