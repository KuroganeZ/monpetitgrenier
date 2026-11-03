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
import { Die, PWA_COLORS } from "@/lib/pwa-art";

// Prisma ne marche pas en Edge runtime → on force nodejs.
export const runtime = "nodejs";
export const contentType = "image/png";
export const size = { width: 1200, height: 630 };
export const alt = "Invitation à une soirée jeux — Mon Petit Grenier";

type Props = {
  params: Promise<{ shareCode: string }>;
};

// Palette « Grenier éclairé » en clair, comme l'icône de l'app.
const BACKGROUND = PWA_COLORS.paper;
const ACCENT = PWA_COLORS.accent;
const FOREGROUND = PWA_COLORS.text;
const MUTED = PWA_COLORS.muted;
const VERMILLON = PWA_COLORS.vermillon;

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
            background: BACKGROUND,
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
          background: BACKGROUND,
          fontFamily: "sans-serif",
        }}
      >
        {/* Bande latérale vermillon */}
        <div
          style={{
            width: 24,
            height: "100%",
            background: VERMILLON,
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
            {/* Le dé de l'icône de l'app */}
            <Die size={48} />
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
                background: ACCENT,
                color: VERMILLON,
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
