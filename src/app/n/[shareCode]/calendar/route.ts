// GET /n/[shareCode]/calendar — génère un fichier .ics téléchargeable pour
// ajouter la soirée au calendrier de l'invité (Google, Apple, Outlook...).

import { getNightByShareCode } from "@/server/nights";

/** Convertit une Date en timestamp ICS UTC : YYYYMMDDTHHMMSSZ. */
function toIcsDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

/** Échappe les caractères spéciaux ICS (RFC 5545). */
function escapeIcs(s: string | null | undefined): string {
  if (!s) return "";
  return s
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ shareCode: string }> },
) {
  const { shareCode } = await params;
  const night = await getNightByShareCode(shareCode);
  if (!night) {
    return new Response("Soirée introuvable", { status: 404 });
  }
  if (night.datePending) {
    return new Response("La date de cette soirée n'est pas encore choisie", {
      status: 409,
    });
  }

  const start = night.date;
  // Durée par défaut : 4 heures (soirée jeux typique).
  const end = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  const now = new Date();

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Mon Petit Grenier//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${night.id}@monpetitgrenier`,
    `DTSTAMP:${toIcsDate(now)}`,
    `DTSTART:${toIcsDate(start)}`,
    `DTEND:${toIcsDate(end)}`,
    `SUMMARY:${escapeIcs(night.title)}`,
    night.description ? `DESCRIPTION:${escapeIcs(night.description)}` : null,
    night.location ? `LOCATION:${escapeIcs(night.location)}` : null,
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter((l): l is string => l !== null);

  const body = lines.join("\r\n");
  // Slug naïf pour le nom de fichier
  const filename = `${night.title.replace(/[^a-zA-Z0-9-_]/g, "_").slice(0, 40)}.ics`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
