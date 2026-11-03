// Apple Touch Icon (180×180 PNG) pour iOS quand l'app est ajoutée à
// l'écran d'accueil. Next.js wire automatiquement le <link rel="apple-touch-icon">.
//
// Design : le dé vermillon « Grenier éclairé » (cf. lib/pwa-art.tsx) sur
// fond papier jusqu'aux bords : iOS arrondit lui-même les coins et
// remplit de noir toute transparence.

import { ImageResponse } from "next/og";
import { DieOnBackground, PWA_COLORS } from "@/lib/pwa-art";

export const runtime = "nodejs";
export const contentType = "image/png";
export const size = { width: 180, height: 180 };

export default function AppleIcon() {
  return new ImageResponse(
    (
      <DieOnBackground
        width={180}
        height={180}
        dieSize={128}
        background={PWA_COLORS.paper}
      />
    ),
    { ...size },
  );
}
