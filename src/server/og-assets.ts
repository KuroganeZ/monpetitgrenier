// Ce que dessinent les images générées par next/og (satori) : polices,
// couvertures BGG et dés des joueurs, mis en data URI.
//
// Partagé par la carte souvenir d'une soirée (app/n/[shareCode]/souvenir)
// et les cartes de la rétrospective (app/(plein-ecran)/retro/…/carte).
//
// Satori ne lit ni le woff2 ni les polices variables : Archivo est livré
// en trois instances fixes (.ttf, cf. src/app/fonts/README.md), tracées
// dans le build par outputFileTracingIncludes (next.config.ts). Et il ne
// lit que le PNG, le JPEG et le GIF : pas le WebP.

import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { db } from "@/lib/db";
import { AVATAR_IMAGES, avatarTraits, avatarPngFile, legacyAvatarImage } from "@/lib/player-avatar";
import { normalizePlayerName } from "@/lib/player-name";

const FONTS_DIR = join(process.cwd(), "src/app/fonts");
const fontsPromise = Promise.all(
  (["titre", "gras", "normal"] as const).map((n) =>
    readFile(join(FONTS_DIR, `archivo-souvenir-${n}.ttf`)),
  ),
);

/**
 * Les polices à passer à ImageResponse : « Archivo Titre » (900, étroite)
 * pour les titres, « Archivo » en 700 et 400 pour le reste.
 */
export async function ogFonts() {
  const [titre, gras, normal] = await fontsPromise;
  return [
    { name: "Archivo Titre", data: titre, weight: 900 as const, style: "normal" as const },
    { name: "Archivo", data: gras, weight: 700 as const, style: "normal" as const },
    { name: "Archivo", data: normal, weight: 400 as const, style: "normal" as const },
  ];
}

/** Une couverture BGG en data URI, ou null si elle ne vient pas à temps. */
export async function coverDataUri(url: string): Promise<string | null> {
  // Seules les couvertures BGG : jamais une adresse arbitraire.
  if (!url.startsWith("https://cf.geekdo-images.com/")) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    // Un WebP éventuel est remplacé par l'initiale du jeu plutôt que de
    // casser toute l'image.
    const type = (res.headers.get("content-type") ?? "").split(";")[0]!.trim();
    if (!["image/png", "image/jpeg", "image/gif"].includes(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return `data:${type};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

/**
 * Le dé d'un joueur, en PNG : satori ne lit pas le WebP des avatars de
 * l'app. D'où une copie PNG de 128 px de chaque dé (public/avatars/png/).
 *
 * Le dé choisi sur la fiche de l'ami, s'il est au carnet ; sinon celui
 * tiré de son prénom. Les images partagées montrent le même dé que l'app.
 */
export async function avatarDataUri(name: string): Promise<string> {
  const player = await db.player.findUnique({
    where: { nameKey: normalizePlayerName(name) },
    select: { avatarDie: true },
  });
  const image = (player?.avatarDie ? AVATAR_IMAGES[player.avatarDie - 1] : undefined)
    ?? avatarTraits(name).image;
  let buf: Buffer;
  try {
    buf = await readFile(join(process.cwd(), "public", avatarPngFile(image)));
  } catch (error) {
    // Une ancienne image reste un secours pour les exports, sans modifier
    // le dé choisi. Ne masque pas une autre erreur d'accès au disque.
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    buf = await readFile(join(process.cwd(), "public", avatarPngFile(legacyAvatarImage(image))));
  }
  return `data:image/png;base64,${buf.toString("base64")}`;
}
