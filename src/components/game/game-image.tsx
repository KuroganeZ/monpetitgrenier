// La boîte d'un jeu, nette quelle que soit la taille à l'écran.
//
// La vignette BGG (≈ 200 × 150 px) est trop petite pour une couverture de
// grille sur un écran de téléphone (≈ 120 px affichés × 3 pixels par
// point) : elle apparaissait pixelisée. L'image d'origine, elle, pèse
// souvent 1 à 3 Mo. On passe donc par l'optimiseur de Next (next/image) :
// le serveur télécharge l'original une fois, le redimensionne à la taille
// demandée par l'écran et garde le résultat en cache.
//
// Seules les images de BGG passent par l'optimiseur (cf. remotePatterns
// dans next.config.ts). Une adresse saisie à la main vers un autre site
// est affichée telle quelle : l'optimiseur la refuserait.
//
// Le parent doit être positionné (relative) et dimensionné : l'image le
// remplit (fill).

import Image from "next/image";
import { cn } from "@/lib/utils";

const OPTIMIZED_HOST = "cf.geekdo-images.com";

function isOptimizable(src: string): boolean {
  try {
    const url = new URL(src);
    return url.protocol === "https:" && url.hostname === OPTIMIZED_HOST;
  } catch {
    return false;
  }
}

type Props = {
  imageUrl: string | null;
  thumbnailUrl: string | null;
  /** Largeur affichée, pour que le navigateur choisisse la bonne taille. */
  sizes: string;
  className?: string;
};

export function GameImage({ imageUrl, thumbnailUrl, sizes, className }: Props) {
  // L'original d'abord : c'est l'optimiseur qui le réduit.
  const src = imageUrl ?? thumbnailUrl;
  if (!src) return null;

  if (!isOptimizable(src)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        loading="lazy"
        className={cn("absolute inset-0 size-full object-cover", className)}
      />
    );
  }

  return (
    <Image
      src={src}
      alt=""
      fill
      sizes={sizes}
      className={cn("object-cover", className)}
    />
  );
}
