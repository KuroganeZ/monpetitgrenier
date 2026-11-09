// Livrets de règles (PDF) : ce qui est accepté à l'envoi.

import { z } from "zod";

export const MAX_RULEBOOK_BYTES = 40 * 1024 * 1024;
export const MAX_RULEBOOKS_PER_GAME = 5;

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
