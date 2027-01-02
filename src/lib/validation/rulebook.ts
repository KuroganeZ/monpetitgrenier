// Livrets de règles (PDF) : ce qui est accepté à l'envoi.
//
// Trois seuils :
//   - MAX_UPLOAD_BYTES : au-delà, l'envoi est refusé ;
//   - COMPRESS_ABOVE_BYTES : au-delà, le serveur compresse le PDF
//     (server/pdf-compress.ts) et garde la version la plus légère ;
//   - BOT_MAX_PDF_BYTES : au-delà, Gemini refuse le PDF. Le livret reste
//     consultable, mais Griotte ne le lit pas.

import { z } from "zod";

const MB = 1024 * 1024;

export const MAX_UPLOAD_BYTES = 150 * MB;
export const COMPRESS_ABOVE_BYTES = 40 * MB;
export const BOT_MAX_PDF_BYTES = 50 * MB;
// Exact, operator-installed private references; ordinary uploads and legacy bot limits are unchanged.
export const MAX_PRIVATE_REFERENCE_PDF_BYTES = 64 * MB;
// Complex games can have a base, tutorial, expansions, FAQ and errata.
export const MAX_RULEBOOKS_PER_GAME = 12;

export const rulebookUploadSchema = z.object({
  gameId: z.string().min(1),
  title: z.string().trim().min(1).max(60),
});

export const rulebookIdSchema = z.string().min(1);

/** Un vrai PDF commence par « %PDF- », quoi que dise son nom. */
export function isPdf(bytes: Uint8Array): boolean {
  const start = "%PDF-";
  return [...start].every((char, i) => bytes[i] === char.charCodeAt(0));
}

/** « Regles_Catan.pdf » → « Regles Catan ». */
export function titleFromFileName(fileName: string): string {
  const title = fileName
    .replace(/\.pdf$/i, "")
    .replace(/[_-]+/g, " ")
    .trim()
    .slice(0, 60);
  return title || "Livret de règles";
}

/** 12 582 912 → « 12,0 Mo ». */
export function megabytes(bytes: number): string {
  return `${(bytes / MB).toFixed(1).replace(".", ",")} Mo`;
}

/** Un livret de ce poids sera-t-il compressé après l'envoi ? */
export function needsCompression(bytes: number): boolean {
  return bytes > COMPRESS_ABOVE_BYTES;
}

/** Ce que renvoie POST /livrets quand le livret est enregistré. */
export const rulebookUploadResultSchema = z.object({
  ok: z.literal(true),
  /** Le poids reçu. */
  size: z.number(),
  /** Une compression est lancée en arrière-plan sur le serveur. */
  compressing: z.boolean(),
});

/** Le complément du message « Livret ajouté », ou null. */
export function uploadNote(size: number, compressing: boolean): string | null {
  if (compressing) {
    return `Le serveur le compresse (${megabytes(size)} au départ) : quelques minutes, le poids affiché baissera ensuite. Griotte ne le lira qu'en dessous de 50 Mo.`;
  }
  if (size > BOT_MAX_PDF_BYTES) {
    return `À ${megabytes(size)}, Griotte ne pourra pas le lire (50 Mo au plus). Le livret reste consultable.`;
  }
  return null;
}
