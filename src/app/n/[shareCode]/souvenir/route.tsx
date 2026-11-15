// La carte souvenir d'une soirée : une image portrait (1080 × 1350, le
// format portrait des réseaux) à partager le lendemain, avec les jeux
// joués, qui a gagné et les dés de ceux qui étaient là.
//
// Autorisée par le shareCode, comme la page invité : quiconque a le lien
// de la soirée peut voir son bilan. Seulement une fois la soirée terminée
// et s'il y a au moins un jeu joué ; sinon 404.
//
// next/og (satori) : un sous-ensemble de HTML/CSS qui devient un PNG.
// Chaque bloc à plusieurs enfants doit être en `display: flex`. Satori ne
// lit ni le woff2 ni les polices variables : polices, couvertures et dés
// sont préparés par server/og-assets.ts.

import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { nightDateLabel } from "@/lib/format-date";
import { isNightOver } from "@/lib/night-window";
import { buildSouvenir, souvenirFootline } from "@/lib/night-souvenir";
import { checkRateLimit } from "@/lib/rate-limit";
import { getNightForGuest } from "@/server/nights";
import { avatarDataUri, coverDataUri, ogFonts } from "@/server/og-assets";

export const runtime = "nodejs";

const W = 1080;
const H = 1350;

const C = {
  ground: "#F3EBDB",
  paper: "#FFFDF8",
  ink: "#2A211B",
  muted: "#6E6157",
  tint: "#EFE5D3",
  vermillon: "#B8402F",
  mustard: "#FBC65E",
  edge: "rgba(42,33,27,0.16)",
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ shareCode: string }> },
) {
  const { shareCode } = await params;

  // Générer l'image coûte : quota par soirée, comme la fiche invité.
  const rl = checkRateLimit(`souvenir:${shareCode}`, { limit: 30, windowMs: 60_000 });
  if (!rl.allowed) {
    return new Response("Trop de demandes, réessaie dans une minute.", { status: 429 });
  }

  const night = await getNightForGuest(shareCode);
  // Server route : rendu par requête, lire l'heure ici est correct.
  if (!night || night.datePending || !isNightOver(night.date, new Date())) notFound();

  const souvenir = buildSouvenir(
    night.nightGames.map((ng) => ({
      gameName: ng.game.name,
      wasPlayed: ng.wasPlayed,
      winnerName: ng.winnerParticipant?.name ?? null,
      scores: ng.playerScores.map((s) => ({ name: s.participant.name, score: s.score })),
      rating: null,
      playNote: null,
      cover: ng.game.thumbnailUrl ?? ng.game.imageUrl,
    })),
    night.participants.filter((p) => p.rsvp === "YES").map((p) => p.name),
  );
  if (!souvenir) notFound();

  const [fonts, covers, faces] = await Promise.all([
    ogFonts(),
    Promise.all(souvenir.games.map((g) => (g.cover ? coverDataUri(g.cover) : null))),
    Promise.all(souvenir.people.map(avatarDataUri)),
  ]);

  // Le titre rétrécit avec sa longueur : il tient sur deux lignes.
  const titleSize = night.title.length > 22 ? 84 : night.title.length > 12 ? 108 : 132;
  const gameRow = souvenir.games.length > 3 ? 150 : 176;

  return new ImageResponse(
    (
      <div
        style={{
          width: W,
          height: H,
          display: "flex",
          flexDirection: "column",
          background: C.ground,
          color: C.ink,
          fontFamily: "Archivo",
          padding: "64px 72px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontFamily: "Archivo Titre", fontSize: 40, color: C.vermillon, letterSpacing: 1 }}>
            MON PETIT GRENIER
          </span>
          <span style={{ fontWeight: 700, fontSize: 26, letterSpacing: 3, color: C.muted }}>
            SOUVENIR DE SOIRÉE
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", marginTop: 40 }}>
          <span
            style={{
              fontFamily: "Archivo Titre",
              fontSize: titleSize,
              lineHeight: 0.92,
              textTransform: "uppercase",
            }}
          >
            {night.title}
          </span>
          <span style={{ fontSize: 34, color: C.muted, marginTop: 18 }}>
            {nightDateLabel(night)}
            {night.location ? ` · ${night.location}` : ""}
          </span>
        </div>

        {faces.length > 0 ? (
          <div style={{ display: "flex", alignItems: "center", marginTop: 36 }}>
            {faces.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- satori, pas le DOM
              <img
                key={i}
                alt=""
                src={src}
                width={96}
                height={96}
                style={{
                  borderRadius: 48,
                  background: C.paper,
                  border: `4px solid ${C.ground}`,
                  marginLeft: i === 0 ? 0 : -18,
                }}
              />
            ))}
            {souvenir.morePeople > 0 ? (
              <span style={{ fontWeight: 700, fontSize: 34, marginLeft: 16 }}>
                +{souvenir.morePeople}
              </span>
            ) : null}
          </div>
        ) : null}

        {/* Les jeux, centrés dans la hauteur qui reste : avec deux jeux,
            ils ne restent pas collés en haut d'une carte à moitié vide. */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: 22,
            marginTop: 44,
            marginBottom: 44,
            flexGrow: 1,
          }}
        >
          {souvenir.games.map((g, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 28,
                height: gameRow,
                padding: 14,
                background: C.paper,
                borderRadius: 26,
                border: `2px solid ${C.edge}`,
                boxShadow: `0 6px 0 rgba(42,33,27,0.14)`,
              }}
            >
              {covers[i] ? (
                // eslint-disable-next-line @next/next/no-img-element -- satori, pas le DOM
                <img
                  alt=""
                  src={covers[i]!}
                  width={gameRow - 28}
                  height={gameRow - 28}
                  style={{ borderRadius: 16, objectFit: "cover", background: C.tint }}
                />
              ) : (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: gameRow - 28,
                    height: gameRow - 28,
                    borderRadius: 16,
                    background: C.tint,
                    fontFamily: "Archivo Titre",
                    fontSize: 64,
                    color: C.muted,
                  }}
                >
                  {g.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
                <span
                  style={{
                    fontFamily: "Archivo Titre",
                    fontSize: 54,
                    lineHeight: 1,
                    textTransform: "uppercase",
                  }}
                >
                  {g.name.length > 26 ? `${g.name.slice(0, 25)}…` : g.name}
                </span>
                <span style={{ fontWeight: 700, fontSize: 32, color: C.vermillon, marginTop: 12 }}>
                  {g.sentence}
                </span>
              </div>
            </div>
          ))}
          {souvenir.moreGames > 0 ? (
            <span style={{ fontWeight: 700, fontSize: 30, color: C.muted }}>
              et {souvenir.moreGames} autre{souvenir.moreGames > 1 ? "s" : ""} jeu
              {souvenir.moreGames > 1 ? "x" : ""}
            </span>
          ) : null}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: `3px solid ${C.ink}`,
            paddingTop: 24,
            fontSize: 30,
          }}
        >
          <span style={{ fontWeight: 700 }}>{souvenirFootline(souvenir)}</span>
          <span style={{ color: C.muted }}>
            {night.owner.name ? `chez ${night.owner.name}` : ""}
          </span>
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      fonts,
      headers: {
        // Une soirée passée ne change presque plus : une heure de cache.
        "Cache-Control": "public, max-age=3600",
      },
    },
  );
}
