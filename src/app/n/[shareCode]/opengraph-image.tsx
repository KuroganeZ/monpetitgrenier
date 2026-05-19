// Image Open Graph dynamique pour chaque soirée.
// URL générée automatiquement par Next.js sur /n/[shareCode]/opengraph-image.
// Attachée automatiquement comme og:image grâce au generateMetadata du
// page.tsx voisin.
//
// Utilise next/og (ImageResponse) — un sous-ensemble HTML/CSS qui devient
// un PNG. Pas de Tailwind ici : tout est en inline styles.

import { ImageResponse } from "next/og";
import { getNightByShareCode } from "@/server/nights";
import { formatNightDate } from "@/lib/format-date";

// Prisma ne marche pas en Edge runtime → on force nodejs.
export const runtime = "nodejs";
export const contentType = "image/png";
export const size = { width: 1200, height: 630 };
export const alt = "Invitation à une soirée jeux — Mon Petit Grenier";

type Props = {
  params: Promise<{ shareCode: string }>;
};

const AMBER = "#D97706";
const AMBER_LIGHT = "#FEF3C7";
const FOREGROUND = "#0F172A";
const MUTED = "#64748B";

export default async function Image({ params }: Props) {
  const { shareCode } = await params;
  const night = await getNightByShareCode(shareCode);

  // Soirée inexistante : on génère quand même une image générique.
  if (!night) {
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
            color: FOREGROUND,
            fontSize: 48,
            fontFamily: "sans-serif",
          }}
        >
          Mon Petit Grenier
        </div>
      ),
      { ...size },
    );
  }

  const dateStr = formatNightDate(night.date);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "white",
          fontFamily: "sans-serif",
        }}
      >
        {/* Bande latérale amber */}
        <div
          style={{
            width: 24,
            height: "100%",
            background: AMBER,
          }}
        />

        {/* Contenu */}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            padding: "60px 70px",
            justifyContent: "space-between",
          }}
        >
          {/* Header brand */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              color: FOREGROUND,
              fontSize: 28,
              fontWeight: 600,
            }}
          >
            {/* Dé amber */}
            <div
              style={{
                width: 48,
                height: 48,
                background: AMBER,
                borderRadius: 10,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                position: "relative",
              }}
            >
              {/* 5 pips blancs */}
              {[
                { top: 9, left: 9 },
                { top: 9, right: 9 },
                { top: 21, left: 21 },
                { bottom: 9, left: 9 },
                { bottom: 9, right: 9 },
              ].map((pos, i) => (
                <div
                  key={i}
                  style={{
                    position: "absolute",
                    width: 6,
                    height: 6,
                    background: "white",
                    borderRadius: "50%",
                    ...pos,
                  }}
                />
              ))}
            </div>
            <span>Mon Petit Grenier</span>
          </div>

          {/* Bloc principal */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 24,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                background: AMBER_LIGHT,
                color: AMBER,
                padding: "10px 20px",
                borderRadius: 999,
                fontSize: 22,
                fontWeight: 600,
                alignSelf: "flex-start",
              }}
            >
              Tu es invité·e
            </div>

            <div
              style={{
                fontSize: 84,
                fontWeight: 700,
                color: FOREGROUND,
                lineHeight: 1.1,
                letterSpacing: "-0.02em",
              }}
            >
              {night.title}
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
                fontSize: 32,
                color: MUTED,
              }}
            >
              <div style={{ display: "flex" }}>{dateStr}</div>
              {night.location ? (
                <div style={{ display: "flex" }}>{night.location}</div>
              ) : null}
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              display: "flex",
              fontSize: 20,
              color: MUTED,
            }}
          >
            Clique pour répondre et voter sur les jeux
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
