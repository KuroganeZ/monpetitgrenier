// Une carte de la rétrospective en image : 1080 × 1920, le format story
// des réseaux, à partager depuis la page /retro/[annee] (bouton
// « Partager » de chaque carte).
//
// Réservée au propriétaire connecté : la rétro raconte toute l'année, pas
// une soirée dont on aurait le lien. Carte inconnue, année à venir ou
// carte sans donnée (cf. buildRetroCards) → 404.
//
// next/og (satori) : chaque bloc à plusieurs enfants est en
// `display: flex`, les textes sont des chaînes uniques. Polices,
// couvertures et dés : server/og-assets.ts.

import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import {
  buildRetroCards,
  isRetroCardId,
  parseRetroYear,
  type RetroCard,
  type RetroTheme,
} from "@/lib/retro";
import { avatarDataUri, coverDataUri, ogFonts } from "@/server/og-assets";
import { getYearRetro } from "@/server/retro";

export const runtime = "nodejs";

const W = 1080;
const H = 1920;

/** Les couleurs de chaque thème, reprises de la carte souvenir et des
    jetons de l'app (globals.css). */
const THEMES: Record<
  RetroTheme,
  { ground: string; ink: string; accent: string; muted: string; band: string; tint: string }
> = {
  creme: {
    ground: "#F3EBDB",
    ink: "#2A211B",
    accent: "#B8402F",
    muted: "#6E6157",
    band: "#FFFDF8",
    tint: "#E6D9C2",
  },
  ardoise: {
    ground: "#264865",
    ink: "#F3EBDB",
    accent: "#FBC65E",
    muted: "rgba(243,235,219,0.72)",
    band: "rgba(255,253,248,0.10)",
    tint: "rgba(255,253,248,0.14)",
  },
  moutarde: {
    ground: "#FBC65E",
    ink: "#2A211B",
    accent: "#8F2F21",
    muted: "rgba(42,33,27,0.72)",
    band: "rgba(255,253,248,0.55)",
    tint: "rgba(42,33,27,0.10)",
  },
  vermillon: {
    // Brique foncée plutôt que le vermillon de la marque : la moutarde y
    // atteint 4,5:1 (cf. components/retro/retro-card.tsx).
    ground: "#8F2F21",
    ink: "#FFFDF8",
    accent: "#FBC65E",
    muted: "rgba(255,253,248,0.78)",
    band: "rgba(255,253,248,0.12)",
    tint: "rgba(255,253,248,0.16)",
  },
};

/** Le grand titre rétrécit avec sa longueur. */
function titleSize(card: RetroCard): number {
  if (card.id === "chiffres") return 300;
  const n = card.title.length;
  if (n <= 8) return 180;
  if (n <= 14) return 140;
  if (n <= 24) return 110;
  return 84;
}

function shorten(s: string, max: number): string {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/** Dés affichés au plus : au-delà, un « +3 ». */
const MAX_FACES = 8;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ annee: string; carte: string }> },
) {
  const session = await auth();
  if (!session?.user) return new Response("Connexion requise.", { status: 401 });

  const { annee, carte } = await params;
  // Route handler : rendu par requête, lire l'heure ici est correct.
  const now = new Date();
  const year = parseRetroYear(annee, now);
  if (year === null || !isRetroCardId(carte)) notFound();

  const cards = buildRetroCards(await getYearRetro(year, now));
  const index = cards.findIndex((c) => c.id === carte);
  const card = cards[index];
  if (!card) notFound();

  const t = THEMES[card.theme];
  const people = card.people ?? [];
  const [fonts, cover, faces] = await Promise.all([
    ogFonts(),
    card.cover ? coverDataUri(card.cover) : Promise.resolve(null),
    Promise.all(people.slice(0, MAX_FACES).map(avatarDataUri)),
  ]);
  const morePeople = people.length - faces.length;
  const single = faces.length === 1;

  return new ImageResponse(
    (
      <div
        style={{
          width: W,
          height: H,
          display: "flex",
          flexDirection: "column",
          background: t.ground,
          color: t.ink,
          fontFamily: "Archivo",
          padding: "96px 88px 80px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontFamily: "Archivo Titre", fontSize: 44, color: t.accent, letterSpacing: 1 }}>
            MON PETIT GRENIER
          </span>
          <span style={{ fontWeight: 700, fontSize: 30, letterSpacing: 4, color: t.muted }}>
            {`RÉTRO ${year}`}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            flexGrow: 1,
            marginTop: 48,
            marginBottom: 48,
          }}
        >
          <span
            style={{
              fontWeight: 700,
              fontSize: 46,
              letterSpacing: 3,
              textTransform: "uppercase",
              color: t.accent,
            }}
          >
            {card.kicker}
          </span>

          {card.cover !== undefined ? (
            cover ? (
              // eslint-disable-next-line @next/next/no-img-element -- satori, pas le DOM
              <img
                alt=""
                src={cover}
                width={620}
                height={620}
                style={{
                  marginTop: 48,
                  borderRadius: 40,
                  objectFit: "cover",
                  background: t.tint,
                  boxShadow: "0 16px 0 rgba(42,33,27,0.18)",
                }}
              />
            ) : (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 620,
                  height: 620,
                  marginTop: 48,
                  borderRadius: 40,
                  background: t.tint,
                  fontFamily: "Archivo Titre",
                  fontSize: 300,
                  color: t.muted,
                }}
              >
                {card.title.slice(0, 1).toUpperCase()}
              </div>
            )
          ) : null}

          {faces.length > 0 ? (
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", marginTop: 48 }}>
              {faces.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element -- satori, pas le DOM
                <img
                  key={i}
                  alt=""
                  src={src}
                  width={single ? 300 : 150}
                  height={single ? 300 : 150}
                  style={{
                    borderRadius: single ? 150 : 75,
                    background: "#FFFDF8",
                    border: `6px solid ${t.ground}`,
                    marginLeft: i === 0 ? 0 : -30,
                  }}
                />
              ))}
              {morePeople > 0 ? (
                <span style={{ fontWeight: 700, fontSize: 52, marginLeft: 20 }}>
                  {`+${morePeople}`}
                </span>
              ) : null}
            </div>
          ) : null}

          <span
            style={{
              fontFamily: "Archivo Titre",
              fontSize: titleSize(card),
              lineHeight: 0.92,
              textTransform: "uppercase",
              marginTop: 40,
            }}
          >
            {shorten(card.title, 40)}
          </span>
          <span style={{ fontWeight: 700, fontSize: 54, marginTop: 28, color: card.id === "chiffres" ? t.muted : t.ink }}>
            {card.sentence}
          </span>

          {card.stats && card.stats.length > 0 ? (
            <div style={{ display: "flex", flexWrap: "wrap", marginTop: 64, gap: 28 }}>
              {card.stats.map((s) => (
                <div
                  key={s.label}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    width: 438,
                    padding: "32px 36px",
                    borderRadius: 32,
                    background: t.band,
                  }}
                >
                  <span style={{ fontFamily: "Archivo Titre", fontSize: 150, lineHeight: 1, color: t.accent }}>
                    {s.value}
                  </span>
                  <span style={{ fontWeight: 700, fontSize: 40, marginTop: 8 }}>{s.label}</span>
                </div>
              ))}
            </div>
          ) : null}

          {card.podium && card.podium.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 20, marginTop: 56 }}>
              {card.podium.map((p) => (
                <div
                  key={p.rank}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 28,
                    padding: "24px 32px",
                    borderRadius: 28,
                    background: t.band,
                  }}
                >
                  <span style={{ fontFamily: "Archivo Titre", fontSize: 64, color: t.accent, width: 56 }}>
                    {String(p.rank)}
                  </span>
                  <span style={{ fontWeight: 700, fontSize: 44, flex: 1 }}>{shorten(p.name, 24)}</span>
                  <span style={{ fontSize: 38, color: t.muted }}>{p.detail}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: `4px solid ${t.ink}`,
            paddingTop: 28,
            fontSize: 34,
          }}
        >
          <span style={{ fontWeight: 700 }}>{`Notre année ${year} en jeux`}</span>
          <span style={{ color: t.muted }}>{`${index + 1} / ${cards.length}`}</span>
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      fonts,
      headers: {
        // Réservée au propriétaire, et l'année en cours bouge encore.
        "Cache-Control": "private, max-age=300",
      },
    },
  );
}
