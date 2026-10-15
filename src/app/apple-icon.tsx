// Apple Touch Icon (180×180 PNG) pour iOS quand l'app est ajoutée à
// l'écran d'accueil. Next.js wire automatiquement le <link rel="apple-touch-icon">.
//
// Design : reprise du dé mustard-600 du favicon, à plus grosse échelle pour
// que les pips restent visibles à 180px.

import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const contentType = "image/png";
export const size = { width: 180, height: 180 };

const AMBER = "#D97706";

export default function AppleIcon() {
  // Coordonnées des 5 pips dans un viewBox 180x180.
  const pips = [
    { top: 40, left: 40 },
    { top: 40, right: 40 },
    { top: 80, left: 80 }, // center
    { bottom: 40, left: 40 },
    { bottom: 40, right: 40 },
  ];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "white",
        }}
      >
        {/* Dé arrondi */}
        <div
          style={{
            position: "relative",
            width: 150,
            height: 150,
            background: AMBER,
            borderRadius: 32,
            display: "flex",
          }}
        >
          {pips.map((pos, i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                width: 20,
                height: 20,
                background: "white",
                borderRadius: "50%",
                ...pos,
              }}
            />
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
