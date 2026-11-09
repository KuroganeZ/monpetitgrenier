// Export de la collection (Paramètres → Données), en CSV ou en JSON.
//
// - CSV : pour un tableur en français (Excel, Numbers, LibreOffice).
//   Séparateur « ; » et virgule décimale (« 54,90 »), comme l'attend un
//   tableur réglé en français ; BOM UTF-8 en tête pour qu'Excel lise bien
//   les accents ; fins de ligne CRLF (la norme du CSV).
// - JSON : pour une machine ou une sauvegarde. Valeurs brutes : nombres,
//   dates ISO, tags en tableau.
//
// Logique pure, testée (collection-export.test.ts) : la lecture en base
// est dans src/server/export.ts, le téléchargement dans
// src/app/api/export/route.ts.

import { ratingToStars } from "@/lib/rating";
import type { WishPriority } from "@prisma/client";
import { WISH_PRIORITY_LABELS } from "@/lib/wishes";

/** Un jeu tel que l'export le reçoit de la base. */
export type ExportGame = {
  name: string;
  wishlist: boolean;
  /** Nom du jeu de base, si c'est une extension. */
  parentName: string | null;
  minPlayers: number;
  maxPlayers: number;
  durationMin: number | null;
  durationMax: number | null;
  complexity: number | null;
  minAge: number | null;
  rating: number | null;
  comment: string | null;
  bggRating: number | null;
  tags: string[];
  storageLocation: string | null;
  priceCents: number | null;
  wishPriority: WishPriority | null;
  playCount: number;
  lastPlayedAt: Date | null;
  playedBefore: boolean;
  publisher: string | null;
  designer: string | null;
  bggId: number | null;
  createdAt: Date;
  /** Date de départ d'un jeu vendu ou donné ; null s'il est toujours là. */
  partedAt: Date | null;
};

export type ExportFormat = "csv" | "json";

// ─── Mise en forme des valeurs ─────────────────────────────────────────

/** « 2026-11-03 », jour de Paris (comme le reste de l'app). */
function isoDay(date: Date): string {
  // Le format canadien-français écrit les dates AAAA-MM-JJ.
  return new Intl.DateTimeFormat("fr-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Nombre à la française : « 7,84 », « 2,5 », « 3 », « 54,90 ». */
function frenchNumber(n: number | string): string {
  return String(n).replace(".", ",");
}

function bggUrl(bggId: number): string {
  return `https://boardgamegeek.com/boardgame/${bggId}`;
}

// ─── CSV ───────────────────────────────────────────────────────────────

type CsvCell = string | number | null;

/** Les colonnes du CSV, dans l'ordre : un en-tête, une valeur. */
const CSV_COLUMNS: { header: string; value: (g: ExportGame) => CsvCell }[] = [
  { header: "Nom", value: (g) => g.name },
  {
    header: "Statut",
    value: (g) => (g.partedAt ? "Parti" : g.wishlist ? "Envie" : "Collection"),
  },
  { header: "Extension de", value: (g) => g.parentName },
  { header: "Joueurs min", value: (g) => g.minPlayers },
  { header: "Joueurs max", value: (g) => g.maxPlayers },
  { header: "Durée min (min)", value: (g) => g.durationMin },
  { header: "Durée max (min)", value: (g) => g.durationMax },
  { header: "Complexité (sur 5)", value: (g) => g.complexity },
  { header: "Âge min", value: (g) => g.minAge },
  {
    header: "Ma note (sur 5)",
    value: (g) => (g.rating == null ? null : ratingToStars(g.rating)),
  },
  { header: "Mon commentaire", value: (g) => g.comment },
  { header: "Note BGG (sur 10)", value: (g) => g.bggRating },
  { header: "Tags", value: (g) => g.tags.join(", ") || null },
  { header: "Rangement", value: (g) => g.storageLocation },
  {
    header: "Prix (€)",
    value: (g) =>
      g.priceCents == null
        ? null
        : frenchNumber((g.priceCents / 100).toFixed(2)),
  },
  {
    header: "Priorité d'envie",
    value: (g) =>
      g.wishPriority ? WISH_PRIORITY_LABELS[g.wishPriority] : null,
  },
  { header: "Parties", value: (g) => g.playCount },
  {
    header: "Dernière partie",
    value: (g) => (g.lastPlayedAt ? isoDay(g.lastPlayedAt) : null),
  },
  {
    header: "Joué avant le journal",
    value: (g) => (g.playedBefore ? "oui" : "non"),
  },
  { header: "Éditeur", value: (g) => g.publisher },
  { header: "Auteur", value: (g) => g.designer },
  { header: "N° BGG", value: (g) => g.bggId },
  { header: "Lien BGG", value: (g) => (g.bggId ? bggUrl(g.bggId) : null) },
  { header: "Ajouté le", value: (g) => isoDay(g.createdAt) },
  {
    header: "Parti le",
    value: (g) => (g.partedAt ? isoDay(g.partedAt) : null),
  },
];

/**
 * Une cellule CSV prête à écrire.
 *
 * - Nombres en virgule décimale (« 7,84 »).
 * - Un texte qui commence par = + - @ serait lu comme une formule par le
 *   tableur (« injection de formule ») : on le préfixe d'une apostrophe,
 *   que le tableur n'affiche pas.
 * - Guillemets autour de la cellule si elle contient ; " ou un retour à
 *   la ligne, les guillemets intérieurs doublés.
 */
export function csvCell(value: CsvCell): string {
  if (value === null) return "";
  if (typeof value === "number") return frenchNumber(value);
  let text = value;
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  if (/[;"\r\n]/.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function toCsv(games: ExportGame[]): string {
  const lines = [
    CSV_COLUMNS.map((c) => csvCell(c.header)).join(";"),
    ...games.map((g) => CSV_COLUMNS.map((c) => csvCell(c.value(g))).join(";")),
  ];
  return "﻿" + lines.join("\r\n") + "\r\n";
}

// ─── JSON ──────────────────────────────────────────────────────────────

export function toJson(games: ExportGame[], exportedAt: Date): string {
  return JSON.stringify(
    {
      exportedAt: exportedAt.toISOString(),
      count: games.length,
      games: games.map((g) => ({
        name: g.name,
        status: g.partedAt ? "parted" : g.wishlist ? "wishlist" : "collection",
        expansionOf: g.parentName,
        players: { min: g.minPlayers, max: g.maxPlayers },
        durationMinutes: { min: g.durationMin, max: g.durationMax },
        complexity: g.complexity,
        minAge: g.minAge,
        // En étoiles (4.5), pas en demi-étoiles stockées (9).
        rating: g.rating == null ? null : ratingToStars(g.rating),
        comment: g.comment,
        bggRating: g.bggRating,
        tags: g.tags,
        storageLocation: g.storageLocation,
        price: g.priceCents == null ? null : g.priceCents / 100,
        wishPriority: g.wishPriority,
        playCount: g.playCount,
        lastPlayedAt: g.lastPlayedAt?.toISOString() ?? null,
        playedBefore: g.playedBefore,
        publisher: g.publisher,
        designer: g.designer,
        bggId: g.bggId,
        bggUrl: g.bggId ? bggUrl(g.bggId) : null,
        addedAt: g.createdAt.toISOString(),
        partedAt: g.partedAt?.toISOString() ?? null,
      })),
    },
    null,
    2,
  );
}

// ─── Fichier ───────────────────────────────────────────────────────────

/** « mon-petit-grenier-2026-11-03.csv » */
export function exportFileName(format: ExportFormat, date: Date): string {
  return `mon-petit-grenier-${isoDay(date)}.${format}`;
}
