// Compression d'un livret PDF trop lourd, avec Ghostscript (« gs »),
// installé dans l'image Docker (Dockerfile).
//
// Réglage « /ebook » : les images sont ramenées à environ 150 ppp, ce qui
// reste net à l'écran ; le texte et les dessins vectoriels ne bougent pas.
// C'est sur les livrets scannés ou pleins d'illustrations qu'on gagne le
// plus.
//
// C'est lent sur le NAS (1 min 20 pour un livret de 9,5 Mo, mesuré le
// 2026-12-01) : la route d'envoi lance la compression APRÈS sa réponse
// (after()), et les compressions passent une à une, dans une file, pour
// ne pas saturer le processeur.
//
// Jamais bloquant : sans Ghostscript (en développement, par exemple), en
// cas d'erreur ou de délai dépassé, la fonction rend null et le livret
// d'origine reste en place.

import "server-only";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { logger } from "@/lib/logger";
import { isPdf } from "@/lib/validation/rulebook";

const run = promisify(execFile);

/** Un très gros livret sur le NAS : plusieurs minutes. */
const TIMEOUT_MS = 20 * 60 * 1000;

/** Le PDF compressé, ou null si Ghostscript n'a pas pu le produire. */
async function runGhostscript(bytes: Uint8Array): Promise<Uint8Array | null> {
  const dir = await mkdtemp(path.join(tmpdir(), "livret-"));
  const input = path.join(dir, "entree.pdf");
  const output = path.join(dir, "sortie.pdf");
  try {
    await writeFile(input, bytes);
    await run(
      "gs",
      [
        "-sDEVICE=pdfwrite",
        "-dCompatibilityLevel=1.5",
        "-dPDFSETTINGS=/ebook",
        "-dSAFER",
        "-dNOPAUSE",
        "-dBATCH",
        "-dQUIET",
        `-sOutputFile=${output}`,
        input,
      ],
      // gs bavarde beaucoup sur certains PDF (avertissements de couleurs) :
      // de la place pour sa sortie, qu'on ne lit pas.
      { timeout: TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024 },
    );
    const result = new Uint8Array(await readFile(output));
    return isPdf(result) ? result : null;
  } catch (err) {
    logger.warn("compression du livret impossible", { err });
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** La file : une compression à la fois. */
let queue: Promise<unknown> = Promise.resolve();

/** Compresse un PDF, après celles déjà en attente. */
export function compressPdf(bytes: Uint8Array): Promise<Uint8Array | null> {
  const job = queue.then(() => runGhostscript(bytes));
  queue = job.catch(() => null);
  return job;
}
