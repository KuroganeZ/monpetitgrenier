"use client";

import Image from "next/image";
import { useState } from "react";
import { legacyAvatarImage } from "@/lib/player-avatar";

type Props = { src: string; width: number; height: number; className?: string };

/** Sprite léger, non optimisé à la volée. En cas d'image manquante, même dé
 * historique (y compris les aperçus du sélecteur), jamais un autre joueur. */
export function AvatarDieImage(props: Props) {
  // Remonter le rendu lors d'un changement de dé, afin d'essayer la nouvelle
  // image et de ne pas conserver l'erreur d'un autre avatar.
  return <DieImage key={props.src} {...props} />;
}

function DieImage({ src, width, height, className }: Props) {
  const [failed, setFailed] = useState(false);
  return (
    <Image
      src={failed ? legacyAvatarImage(src) : src}
      width={width}
      height={height}
      className={className}
      unoptimized
      draggable={false}
      alt=""
      onError={() => setFailed(true)}
    />
  );
}
